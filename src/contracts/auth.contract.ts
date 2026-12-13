import { z } from 'zod';

export const RoleSchema = z.enum(['ADMIN', 'CLINICIAN', 'PATIENT']);
export type Role = z.infer<typeof RoleSchema>;

export const AUTH_ERROR_CODES = [
  'AUTH_UNAUTHENTICATED',
  'AUTH_INVALID_CREDENTIALS',
  'AUTH_SESSION_EXPIRED',
  'SESSION_REVOKED',
  'AUTH_FORBIDDEN',
] as const;

export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export type DomainErrorCode =
  | AuthErrorCode
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'DUPLICATE_MRN'
  | 'TERMINAL_STATE_CONFLICT'
  | 'METHOD_NOT_ALLOWED'
  | 'INTERNAL_ERROR';

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly statusCode: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: DomainErrorCode,
    statusCode: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function isDomainError(err: unknown): err is DomainError {
  return err instanceof DomainError;
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface SessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export const LoginInputSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export type LoginInput = z.infer<typeof LoginInputSchema>;
export type LoginRequest = LoginInput;

export const RegisterUserInputSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(1).max(120),
  role: RoleSchema,
});

export type RegisterUserInput = z.infer<typeof RegisterUserInputSchema>;

export interface LoginResult {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  user: SessionUser;
}

export interface ValidatedSession {
  sessionId: string;
  expiresAt: string;
  user: SessionUser;
}

export interface PatientAccessTarget {
  id: string;
  assignedClinicianIds: readonly string[];
  patientUserId?: string | null;
}

export interface AuthService {
  hashPassword(password: string): Promise<string>;
  verifyPassword(password: string, passwordHash: string): Promise<boolean>;
  login(input: LoginInput): Promise<LoginResult>;
  validateSession(sessionToken: string, now?: Date): Promise<ValidatedSession>;
  revokeSession(sessionTokenOrId: string, actor?: SessionUser): Promise<void>;
  assertRole(actor: SessionUser | null | undefined, allowedRoles: readonly Role[]): void;
  assertPatientAccess(
    actor: SessionUser | null | undefined,
    patient: PatientAccessTarget | null | undefined,
  ): void;
}
