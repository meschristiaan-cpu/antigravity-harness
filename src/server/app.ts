import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import cookieParser from 'cookie-parser';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import {
  DomainError,
  type AuditQueryFilter,
  type AuditService,
  type AuthService,
  type ClinicalCategory,
  type DossierService,
  type EntryStatus,
  type ListEntriesFilter,
  type LogSink,
  type SafeLogger,
  type SessionUser,
} from '../contracts';
import {
  createAuditService,
  createAuthService,
  createDossierService,
  createSafeLogger,
  sanitizeErrorResponse,
} from '../domain';
import {
  getClearSessionCookieOptions,
  getSessionCookieOptions,
  resolveCookieSecret,
  SESSION_COOKIE_NAME,
  signSessionCookie,
  verifySessionCookie,
} from './cookies';
import { openSqliteDatabase } from './sqlite-db';
import { createSqliteRepositories, type RepositoryBundle } from './sqlite-repositories';

export interface CreateAppOptions {
  dbPath?: string;
  cookieSecret?: string;
  secureCookie?: boolean;
  sessionTtlMs?: number;
  logSink?: LogSink;
  serveStatic?: boolean;
  staticDir?: string;
  now?: () => Date;
}

export interface AppInstance {
  app: Express;
  db: DatabaseSync;
  repos: RepositoryBundle;
  services: {
    auth: AuthService;
    dossier: DossierService;
    audit: AuditService;
  };
  logger: SafeLogger;
  close: () => void;
}

interface AuthLocals {
  user: SessionUser;
  sessionId: string;
  sessionToken: string;
}

type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

function asyncHandler(fn: AsyncRequestHandler): RequestHandler {
  return (req, res, next) => {
    void fn(req, res, next).catch(next);
  };
}

function getAuthContext(res: Response): AuthLocals {
  const authContext = res.locals.auth as AuthLocals | undefined;
  if (!authContext) {
    throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
  }
  return authContext;
}

function getOptionalStringQuery(value: unknown, fieldName: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new DomainError('VALIDATION_ERROR', 400, `Invalid query parameter: ${fieldName}`);
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function resolveRoutePathForLog(req: Request): string {
  const routeObj = req.route as { path?: unknown } | undefined;
  if (routeObj && typeof routeObj.path === 'string') {
    return `${req.baseUrl}${routeObj.path}`;
  }
  // Use req.path (never req.originalUrl) so query parameters are never logged
  return req.path;
}

export function createApp(options: CreateAppOptions = {}): AppInstance {
  const db = openSqliteDatabase(options.dbPath ?? ':memory:');
  const repos = createSqliteRepositories(db);
  const logger = createSafeLogger(options.logSink);
  const cookieSecret = resolveCookieSecret(options.cookieSecret);

  const audit = createAuditService({
    audit: repos.audit,
    now: options.now,
  });

  const auth = createAuthService({
    users: repos.users,
    sessions: repos.sessions,
    audit,
    sessionTtlMs: options.sessionTtlMs,
    now: options.now,
  });

  const dossier = createDossierService({
    patients: repos.patients,
    entries: repos.entries,
    auth,
    audit,
    now: options.now,
  });

  const services = { auth, dossier, audit };

  const app = express();
  app.disable('x-powered-by');

  // Security headers middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  // Zero-PHI structured HTTP request logging middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const startTime = performance.now();
    res.on('finish', () => {
      const durationMs = Math.round((performance.now() - startTime) * 100) / 100;
      const statusCode = res.statusCode;
      const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
      const authContext = res.locals.auth as AuthLocals | undefined;

      logger[level]('http_request', {
        method: req.method,
        path: resolveRoutePathForLog(req),
        statusCode,
        durationMs,
        ...(authContext ? { actorRole: authContext.user.role } : {}),
      });
    });
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  // Public API routes
  const apiRouter = express.Router();

  apiRouter.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  apiRouter.post(
    '/auth/login',
    asyncHandler(async (req: Request, res: Response) => {
      const result = await services.auth.login(req.body);
      const signedCookieValue = signSessionCookie(result.sessionToken, cookieSecret);
      res.cookie(
        SESSION_COOKIE_NAME,
        signedCookieValue,
        getSessionCookieOptions({
          secureCookie: options.secureCookie,
          expiresAt: result.expiresAt,
        }),
      );
      res.status(200).json({ user: result.user });
    }),
  );

  // Auth middleware protecting all remaining /api/** routes
  const requireAuth = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const cookies = req.cookies as Record<string, unknown> | undefined;
      const rawCookie = cookies?.[SESSION_COOKIE_NAME];
      if (typeof rawCookie !== 'string' || rawCookie.length === 0) {
        throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
      }

      const sessionToken = verifySessionCookie(rawCookie, cookieSecret);
      if (!sessionToken) {
        throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Invalid session cookie');
      }

      const validated = await services.auth.validateSession(sessionToken);
      res.locals.auth = {
        user: validated.user,
        sessionId: validated.sessionId,
        sessionToken,
      } satisfies AuthLocals;

      next();
    },
  );

  apiRouter.use(requireAuth);

  // Authenticated auth routes
  apiRouter.post(
    '/auth/logout',
    asyncHandler(async (_req: Request, res: Response) => {
      const { user, sessionToken } = getAuthContext(res);
      await services.auth.revokeSession(sessionToken, user);
      res.clearCookie(
        SESSION_COOKIE_NAME,
        getClearSessionCookieOptions({ secureCookie: options.secureCookie }),
      );
      res.status(204).send();
    }),
  );

  apiRouter.get('/auth/me', (_req: Request, res: Response) => {
    const { user } = getAuthContext(res);
    res.status(200).json({ user });
  });

  // Patient routes
  apiRouter.get(
    '/patients',
    asyncHandler(async (_req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const patients = await services.dossier.listPatients(user);
      res.status(200).json({ patients });
    }),
  );

  apiRouter.post(
    '/patients',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const patient = await services.dossier.createPatient(user, req.body);
      res.status(201).json({ patient });
    }),
  );

  apiRouter.get(
    '/patients/:patientId',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const patient = await services.dossier.getPatient(user, req.params.patientId);
      res.status(200).json({ patient });
    }),
  );

  // Clinical entries routes
  apiRouter.get(
    '/patients/:patientId/entries',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const category = getOptionalStringQuery(req.query.category, 'category');
      const status = getOptionalStringQuery(req.query.status, 'status');

      const filter: ListEntriesFilter | undefined =
        category !== undefined || status !== undefined
          ? {
              ...(category !== undefined ? { category: category as ClinicalCategory } : {}),
              ...(status !== undefined ? { status: status as EntryStatus } : {}),
            }
          : undefined;

      const entries = await services.dossier.listEntries(user, req.params.patientId, filter);
      res.status(200).json({ entries });
    }),
  );

  apiRouter.post(
    '/patients/:patientId/entries',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const entry = await services.dossier.createEntry(user, req.params.patientId, req.body);
      res.status(201).json({ entry });
    }),
  );

  apiRouter.post(
    '/patients/:patientId/entries/:entryId/amend',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const entry = await services.dossier.amendEntry(
        user,
        req.params.patientId,
        req.params.entryId,
        req.body,
      );
      const supersededEntry = await repos.entries.findById(req.params.entryId);
      res.status(201).json({ entry, supersededEntry });
    }),
  );

  apiRouter.post(
    '/patients/:patientId/entries/:entryId/void',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const entry = await services.dossier.voidEntry(
        user,
        req.params.patientId,
        req.params.entryId,
        req.body,
      );
      res.status(200).json({ entry });
    }),
  );

  // Explicit 405 Method Not Allowed for immutable clinical entries (INV-D2)
  const rejectEntryMutation = asyncHandler(async (req: Request, res: Response) => {
    const { user } = getAuthContext(res);
    await services.audit.record({
      actorId: user.id,
      role: user.role,
      action: 'AUTH_DENIED',
      resourceType: 'CLINICAL_ENTRY',
      resourceId: req.params.entryId ?? req.params.patientId ?? null,
      outcome: 'DENIED',
      metadata: {
        method: req.method,
        reason: 'IMMUTABLE_CLINICAL_ENTRY',
      },
    });
    res.setHeader('Allow', 'POST');
    throw new DomainError(
      'METHOD_NOT_ALLOWED',
      405,
      'Clinical entries are immutable; use amend or void endpoints instead',
    );
  });

  apiRouter
    .route('/patients/:patientId/entries/:entryId')
    .put(rejectEntryMutation)
    .patch(rejectEntryMutation)
    .delete(rejectEntryMutation);

  apiRouter
    .route('/patients/:patientId/entries')
    .put(rejectEntryMutation)
    .patch(rejectEntryMutation)
    .delete(rejectEntryMutation);

  // Audit routes (ADMIN-only, append-only)
  apiRouter.get(
    '/audit',
    asyncHandler(async (req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const actorId = getOptionalStringQuery(req.query.actorId, 'actorId');
      const action = getOptionalStringQuery(req.query.action, 'action');
      const resourceType = getOptionalStringQuery(req.query.resourceType, 'resourceType');
      const resourceId = getOptionalStringQuery(req.query.resourceId, 'resourceId');
      const outcome = getOptionalStringQuery(req.query.outcome, 'outcome');
      const limit = getOptionalStringQuery(req.query.limit, 'limit');
      const offset = getOptionalStringQuery(req.query.offset, 'offset');

      const rawFilter: Record<string, unknown> = {};
      if (actorId !== undefined) rawFilter.actorId = actorId;
      if (action !== undefined) rawFilter.action = action;
      if (resourceType !== undefined) rawFilter.resourceType = resourceType;
      if (resourceId !== undefined) rawFilter.resourceId = resourceId;
      if (outcome !== undefined) rawFilter.outcome = outcome;
      if (limit !== undefined) rawFilter.limit = limit;
      if (offset !== undefined) rawFilter.offset = offset;

      const filter =
        Object.keys(rawFilter).length > 0
          ? (rawFilter as unknown as AuditQueryFilter)
          : undefined;

      const events = await services.audit.list(user, filter);
      const verification = await services.audit.verifyChain(user);
      res.status(200).json({
        events,
        chainValid: verification.valid,
        verification,
      });
    }),
  );

  apiRouter.get(
    '/audit/verify',
    asyncHandler(async (_req: Request, res: Response) => {
      const { user } = getAuthContext(res);
      const result = await services.audit.verifyChain(user);
      res.status(200).json(result);
    }),
  );

  // Explicit 405 Method Not Allowed for append-only audit log (INV-D3)
  const rejectAuditMutation = asyncHandler(async (req: Request, res: Response) => {
    const { user } = getAuthContext(res);
    await services.audit.record({
      actorId: user.id,
      role: user.role,
      action: 'AUTH_DENIED',
      resourceType: 'AUDIT',
      resourceId: req.params.eventId ?? null,
      outcome: 'DENIED',
      metadata: {
        method: req.method,
        reason: 'APPEND_ONLY_AUDIT_LOG',
      },
    });
    res.setHeader('Allow', 'GET');
    throw new DomainError(
      'METHOD_NOT_ALLOWED',
      405,
      'Audit events are append-only and cannot be modified or deleted',
    );
  });

  apiRouter
    .route('/audit')
    .post(rejectAuditMutation)
    .put(rejectAuditMutation)
    .patch(rejectAuditMutation)
    .delete(rejectAuditMutation);

  apiRouter
    .route('/audit/:eventId')
    .put(rejectAuditMutation)
    .patch(rejectAuditMutation)
    .delete(rejectAuditMutation);

  // Unknown /api/* fallback
  apiRouter.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new DomainError('NOT_FOUND', 404, 'API endpoint not found'));
  });

  app.use('/api', apiRouter);

  // Optional static file serving of Vite dist/ with SPA fallback
  if (options.serveStatic) {
    const staticDir = options.staticDir ?? resolve(process.cwd(), 'dist');
    if (existsSync(staticDir)) {
      app.use(express.static(staticDir));
      app.get('*', (req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/api')) {
          next();
          return;
        }
        const indexPath = resolve(staticDir, 'index.html');
        if (existsSync(indexPath)) {
          res.sendFile(indexPath);
          return;
        }
        next();
      });
    }
  }

  // Centralized error handler — zero PHI or stack trace leakage (INV-D4)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    let normalizedError: unknown = err;
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: unknown }).status === 400
    ) {
      normalizedError = new DomainError(
        'VALIDATION_ERROR',
        400,
        'Malformed JSON request body',
      );
    }

    const sanitized = sanitizeErrorResponse(normalizedError);

    if (sanitized.statusCode >= 500) {
      logger.error('unhandled_server_error', {
        statusCode: sanitized.statusCode,
        code: sanitized.body.error.code,
        error: normalizedError,
      });
    }

    res.status(sanitized.statusCode).json(sanitized.body);
  });

  let closed = false;
  function close(): void {
    if (!closed) {
      closed = true;
      db.close();
    }
  }

  return {
    app,
    db,
    repos,
    services,
    logger,
    close,
  };
}
