import {
  isDomainError,
  PHI_SENSITIVE_KEYS,
  REDACTED_VALUE,
  type LogEntry,
  type LogLevel,
  type LogSink,
  type RedactPhiFn,
  type SafeLogger,
  type SanitizeErrorResponseFn,
  type SanitizedErrorResponse,
} from '../contracts';

const MAX_REDACTION_DEPTH = 32;

const EXTRA_SENSITIVE_TOKENS = ['secret', 'dob', 'ssn', 'apikey', 'privatekey', 'passphrase'] as const;

const NORMALIZED_EXACT_SENSITIVE_KEYS = new Set<string>([
  ...PHI_SENSITIVE_KEYS.map((key) => normalizeKey(key)),
  ...EXTRA_SENSITIVE_TOKENS,
]);

const SENSITIVE_KEY_TOKENS = new Set<string>([
  ...PHI_SENSITIVE_KEYS.flatMap((key) => {
    const normalized = normalizeKey(key);
    return normalized.length >= 3 ? [normalized] : [];
  }),
  'note',
  'diagnoses',
  'medications',
  'allergies',
  'dob',
  'ssn',
  'secret',
  'passphrase',
]);

// Multi-word compound sensitive keys safe for normalized substring checks
const COMPOUND_SENSITIVE_SUBSTRINGS = [
  'fullname',
  'dateofbirth',
  'password',
  'sessiontoken',
  'setcookie',
  'authorization',
  'chiefcomplaint',
  'apikey',
  'privatekey',
] as const;

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function tokenizeKey(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

export function isSensitiveKey(key: string): boolean {
  const normalized = normalizeKey(key);
  if (NORMALIZED_EXACT_SENSITIVE_KEYS.has(normalized)) {
    return true;
  }

  for (const compound of COMPOUND_SENSITIVE_SUBSTRINGS) {
    if (normalized.includes(compound)) {
      return true;
    }
  }

  const tokens = tokenizeKey(key);
  for (const token of tokens) {
    if (SENSITIVE_KEY_TOKENS.has(token)) {
      return true;
    }
  }

  return false;
}

const SENSITIVE_ASSIGNMENT_REGEX =
  /\b(fullName|full_name|dateOfBirth|date_of_birth|mrn|password|passwordHash|cookie|set-cookie|authorization|sessionToken|session|dossier_session|token|notes|diagnosis|medication|allergy|email)\s*[:=]\s*[^\s;,&]+/gi;

const BEARER_OR_BASIC_REGEX = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const MRN_VALUE_REGEX = /\bMRN-[A-Za-z0-9_-]+\b/g;
const EMAIL_VALUE_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

export function scrubSensitiveText(input: string): string {
  return input
    .replace(BEARER_OR_BASIC_REGEX, (_match, scheme: string) => `${scheme} ${REDACTED_VALUE}`)
    .replace(
      SENSITIVE_ASSIGNMENT_REGEX,
      (_match, key: string) => `${key}=${REDACTED_VALUE}`,
    )
    .replace(MRN_VALUE_REGEX, REDACTED_VALUE)
    .replace(EMAIL_VALUE_REGEX, REDACTED_VALUE);
}

function redactRecursive(
  value: unknown,
  ancestors: WeakSet<object>,
  depth: number,
): unknown {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'number'
  ) {
    return value;
  }

  if (typeof value === 'string') {
    return scrubSensitiveText(value);
  }

  if (typeof value === 'bigint') {
    return value.toString();
  }

  if (typeof value === 'symbol' || typeof value === 'function') {
    return '[UNSERIALIZABLE]';
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '[INVALID_DATE]' : value.toISOString();
  }

  if (value instanceof RegExp) {
    return value.toString();
  }

  if (depth >= MAX_REDACTION_DEPTH) {
    return '[MAX_DEPTH]';
  }

  if (typeof value !== 'object') {
    return REDACTED_VALUE;
  }

  if (ancestors.has(value)) {
    return '[Circular]';
  }

  if (value instanceof Error) {
    ancestors.add(value);
    try {
      if (isDomainError(value)) {
        const sanitizedDetails =
          value.details !== undefined
            ? (redactRecursive(value.details, ancestors, depth + 1) as Record<string, unknown>)
            : undefined;
        return {
          name: value.name,
          code: value.code,
          statusCode: value.statusCode,
          message: scrubSensitiveText(value.message),
          ...(sanitizedDetails !== undefined ? { details: sanitizedDetails } : {}),
        };
      }
      return {
        name: value.name,
        message: REDACTED_VALUE,
      };
    } finally {
      ancestors.delete(value);
    }
  }

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => redactRecursive(item, ancestors, depth + 1));
    }

    if (value instanceof Set) {
      return Array.from(value, (item) => redactRecursive(item, ancestors, depth + 1));
    }

    if (value instanceof Map) {
      const result: Record<string, unknown> = {};
      for (const [entryKey, entryValue] of value.entries()) {
        const keyStr = String(entryKey);
        result[keyStr] = isSensitiveKey(keyStr)
          ? REDACTED_VALUE
          : redactRecursive(entryValue, ancestors, depth + 1);
      }
      return result;
    }

    const result: Record<string, unknown> = {};
    for (const [key, propValue] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        result[key] = REDACTED_VALUE;
      } else {
        result[key] = redactRecursive(propValue, ancestors, depth + 1);
      }
    }
    return result;
  } finally {
    ancestors.delete(value);
  }
}

export const redactPhi: RedactPhiFn = (value: unknown): unknown => {
  return redactRecursive(value, new WeakSet<object>(), 0);
};

export const sanitizeErrorResponse: SanitizeErrorResponseFn = (
  err: unknown,
): SanitizedErrorResponse => {
  if (isDomainError(err)) {
    const safeDetails =
      err.details !== undefined
        ? (redactPhi(err.details) as Record<string, unknown>)
        : undefined;

    return {
      statusCode: err.statusCode,
      body: {
        error: {
          code: err.code,
          message: scrubSensitiveText(err.message),
          ...(safeDetails !== undefined ? { details: safeDetails } : {}),
        },
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected internal error occurred',
      },
    },
  };
};

function defaultLogSink(serializedLine: string, entry: LogEntry): void {
  const output = `${serializedLine}\n`;
  if (entry.level === 'error') {
    process.stderr.write(output);
  } else {
    process.stdout.write(output);
  }
}

export function createSafeLogger(sink: LogSink = defaultLogSink): SafeLogger {
  function emit(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    const sanitizedContext =
      context !== undefined
        ? (redactPhi(context) as Record<string, unknown>)
        : undefined;

    const entry: LogEntry = {
      level,
      message: scrubSensitiveText(message),
      timestamp: new Date().toISOString(),
      ...(sanitizedContext !== undefined ? { context: sanitizedContext } : {}),
    };

    const serializedLine = JSON.stringify(entry);
    sink(serializedLine, entry);
  }

  return {
    debug(message: string, context?: Record<string, unknown>): void {
      emit('debug', message, context);
    },
    info(message: string, context?: Record<string, unknown>): void {
      emit('info', message, context);
    },
    warn(message: string, context?: Record<string, unknown>): void {
      emit('warn', message, context);
    },
    error(message: string, context?: Record<string, unknown>): void {
      emit('error', message, context);
    },
  };
}
