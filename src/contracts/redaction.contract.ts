export const REDACTED_VALUE = '[REDACTED]' as const;

export const PHI_SENSITIVE_KEYS = [
  'fullName',
  'dateOfBirth',
  'mrn',
  'notes',
  'diagnosis',
  'medication',
  'allergy',
  'password',
  'passwordHash',
  'cookie',
  'set-cookie',
  'authorization',
  'sessionToken',
  'token',
  'substance',
  'reaction',
  'chiefComplaint',
  'assessment',
  'plan',
  'description',
  'dosage',
  'frequency',
  'email',
] as const;

export type PhiSensitiveKey = (typeof PHI_SENSITIVE_KEYS)[number];

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: Record<string, unknown>;
}

export type LogSink = (serializedLine: string, entry: LogEntry) => void;

export interface SafeLogger {
  debug(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
}

export interface SanitizedErrorResponse {
  statusCode: number;
  body: {
    error: {
      code: string;
      message: string;
      details?: Record<string, unknown>;
    };
  };
}

export type RedactPhiFn = (value: unknown) => unknown;
export type SanitizeErrorResponseFn = (err: unknown) => SanitizedErrorResponse;
