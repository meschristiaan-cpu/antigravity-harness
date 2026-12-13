import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import {
  DomainError,
  LoginInputSchema,
  type AuthService,
  type LoginInput,
  type LoginResult,
  type PatientAccessTarget,
  type Role,
  type SessionUser,
  type ValidatedSession,
} from '../contracts';
import type { UserRecord } from './repositories';
import type { AuthServiceDeps } from './index';

const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const SESSION_TOKEN_BYTES = 32;

// Constant dummy hash used to equalize timing when a login email does not exist
const DUMMY_SALT = Buffer.from('00112233445566778899aabbccddeeff', 'hex');

function deriveScryptKey(
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number; maxmem: number },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

export function hashSessionToken(sessionToken: string): string {
  return createHash('sha256').update(sessionToken).digest('hex');
}

function toSessionUser(user: UserRecord): SessionUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}

export function createAuthService(deps: AuthServiceDeps): AuthService {
  const sessionTtlMs = deps.sessionTtlMs ?? DEFAULT_SESSION_TTL_MS;
  const getNow = deps.now ?? (() => new Date());

  async function hashPassword(password: string): Promise<string> {
    const salt = randomBytes(SCRYPT_SALT_BYTES);
    const derivedKey = await deriveScryptKey(password, salt, SCRYPT_KEY_LENGTH, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    });
    return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
  }

  async function verifyPassword(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    if (typeof password !== 'string' || typeof passwordHash !== 'string') {
      return false;
    }

    const parts = passwordHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') {
      return false;
    }

    const n = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const saltHex = parts[4];
    const keyHex = parts[5];

    if (
      !Number.isInteger(n) ||
      !Number.isInteger(r) ||
      !Number.isInteger(p) ||
      n <= 1 ||
      (n & (n - 1)) !== 0 ||
      r <= 0 ||
      p <= 0 ||
      !saltHex ||
      !keyHex ||
      !/^[a-f0-9]+$/i.test(saltHex) ||
      !/^[a-f0-9]+$/i.test(keyHex) ||
      saltHex.length % 2 !== 0 ||
      keyHex.length % 2 !== 0
    ) {
      return false;
    }

    const salt = Buffer.from(saltHex, 'hex');
    const expectedKey = Buffer.from(keyHex, 'hex');
    if (salt.length === 0 || expectedKey.length === 0) {
      return false;
    }

    try {
      const derivedKey = await deriveScryptKey(password, salt, expectedKey.length, {
        N: n,
        r,
        p,
        maxmem: SCRYPT_MAXMEM,
      });
      if (derivedKey.length !== expectedKey.length) {
        return false;
      }
      return timingSafeEqual(derivedKey, expectedKey);
    } catch {
      return false;
    }
  }

  async function login(input: LoginInput): Promise<LoginResult> {
    const parsed = LoginInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Invalid login request', {
        issues: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          code: issue.code,
        })),
      });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const user = await deps.users.findByEmail(normalizedEmail);

    if (!user) {
      // Perform dummy scrypt derivation to mitigate user-enumeration timing attacks
      await deriveScryptKey(parsed.data.password, DUMMY_SALT, SCRYPT_KEY_LENGTH, {
        N: SCRYPT_N,
        r: SCRYPT_R,
        p: SCRYPT_P,
        maxmem: SCRYPT_MAXMEM,
      });

      if (deps.audit) {
        await deps.audit.record({
          actorId: null,
          role: 'ANONYMOUS',
          action: 'AUTH_LOGIN',
          resourceType: 'AUTH',
          resourceId: null,
          outcome: 'FAILURE',
        });
      }

      throw new DomainError(
        'AUTH_INVALID_CREDENTIALS',
        401,
        'Invalid email or password',
      );
    }

    const passwordValid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!passwordValid) {
      if (deps.audit) {
        await deps.audit.record({
          actorId: user.id,
          role: user.role,
          action: 'AUTH_LOGIN',
          resourceType: 'AUTH',
          resourceId: user.id,
          outcome: 'FAILURE',
        });
      }

      throw new DomainError(
        'AUTH_INVALID_CREDENTIALS',
        401,
        'Invalid email or password',
      );
    }

    const now = getNow();
    const sessionId = randomUUID();
    const sessionToken = randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
    const tokenHash = hashSessionToken(sessionToken);
    const createdAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + sessionTtlMs).toISOString();

    await deps.sessions.create({
      id: sessionId,
      tokenHash,
      userId: user.id,
      createdAt,
      expiresAt,
      revokedAt: null,
    });

    if (deps.audit) {
      await deps.audit.record({
        actorId: user.id,
        role: user.role,
        action: 'AUTH_LOGIN',
        resourceType: 'SESSION',
        resourceId: sessionId,
        outcome: 'SUCCESS',
      });
    }

    return {
      sessionId,
      sessionToken,
      expiresAt,
      user: toSessionUser(user),
    };
  }

  async function validateSession(
    sessionToken: string,
    now?: Date,
  ): Promise<ValidatedSession> {
    if (typeof sessionToken !== 'string' || sessionToken.trim().length === 0) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
    }

    const tokenHash = hashSessionToken(sessionToken);
    const session = await deps.sessions.findByTokenHash(tokenHash);
    if (!session) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Invalid session');
    }

    if (session.revokedAt !== null) {
      throw new DomainError('SESSION_REVOKED', 401, 'Session has been revoked');
    }

    const checkTime = now ?? getNow();
    if (checkTime.getTime() >= new Date(session.expiresAt).getTime()) {
      throw new DomainError('AUTH_SESSION_EXPIRED', 401, 'Session has expired');
    }

    const user = await deps.users.findById(session.userId);
    if (!user) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Invalid session');
    }

    return {
      sessionId: session.id,
      expiresAt: session.expiresAt,
      user: toSessionUser(user),
    };
  }

  async function revokeSession(
    sessionTokenOrId: string,
    actor?: SessionUser,
  ): Promise<void> {
    if (typeof sessionTokenOrId !== 'string' || sessionTokenOrId.trim().length === 0) {
      return;
    }

    const revokedAt = getNow().toISOString();
    const byId = await deps.sessions.findById(sessionTokenOrId);
    const session =
      byId ?? (await deps.sessions.findByTokenHash(hashSessionToken(sessionTokenOrId)));

    if (!session) {
      return;
    }

    await deps.sessions.revokeById(session.id, revokedAt);

    if (deps.audit) {
      const owner = actor ?? (await deps.users.findById(session.userId));
      const isSelfLogout = actor === undefined || actor.id === session.userId;

      await deps.audit.record({
        actorId: actor?.id ?? owner?.id ?? session.userId,
        role: actor?.role ?? owner?.role ?? 'ANONYMOUS',
        action: isSelfLogout ? 'AUTH_LOGOUT' : 'AUTH_SESSION_REVOKED',
        resourceType: 'SESSION',
        resourceId: session.id,
        outcome: 'SUCCESS',
      });
    }
  }

  function assertRole(
    actor: SessionUser | null | undefined,
    allowedRoles: readonly Role[],
  ): void {
    if (!actor) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
    }

    if (!allowedRoles.includes(actor.role)) {
      throw new DomainError('AUTH_FORBIDDEN', 403, 'Insufficient role permissions');
    }
  }

  function assertPatientAccess(
    actor: SessionUser | null | undefined,
    patient: PatientAccessTarget | null | undefined,
  ): void {
    if (!actor) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
    }

    if (!patient) {
      if (actor.role === 'ADMIN') {
        throw new DomainError('NOT_FOUND', 404, 'Patient not found');
      }
      throw new DomainError('AUTH_FORBIDDEN', 403, 'Access to patient record denied');
    }

    if (actor.role === 'ADMIN') {
      return;
    }

    if (actor.role === 'CLINICIAN') {
      if (patient.assignedClinicianIds.includes(actor.id)) {
        return;
      }
      throw new DomainError('AUTH_FORBIDDEN', 403, 'Access to patient record denied');
    }

    if (actor.role === 'PATIENT') {
      if (
        typeof patient.patientUserId === 'string' &&
        patient.patientUserId.length > 0 &&
        patient.patientUserId === actor.id
      ) {
        return;
      }
      throw new DomainError('AUTH_FORBIDDEN', 403, 'Access to patient record denied');
    }

    throw new DomainError('AUTH_FORBIDDEN', 403, 'Access to patient record denied');
  }

  return {
    hashPassword,
    verifyPassword,
    login,
    validateSession,
    revokeSession,
    assertRole,
    assertPatientAccess,
  };
}
