import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createApp } from './app';
import { seedDemoClinicData } from './seed';

async function main(): Promise<void> {
  const port = Number(process.env.PORT ?? 3001);
  const dbPath = process.env.DB_PATH ?? './data/medical-dossier.db';
  const shouldSeed = process.env.SEED_DEMO_DATA !== 'false';
  const serveStatic = process.env.SERVE_STATIC === 'true';

  if (dbPath !== ':memory:' && !dbPath.startsWith('file:')) {
    mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  }

  const instance = createApp({
    dbPath,
    serveStatic,
    secureCookie: process.env.NODE_ENV === 'production' && process.env.ALLOW_INSECURE_COOKIE !== 'true',
  });

  if (shouldSeed) {
    await seedDemoClinicData(
      instance.repos,
      instance.services.auth,
      instance.services.dossier,
    );
  }

  const server = instance.app.listen(port, () => {
    instance.logger.info('server_started', {
      port,
      serveStatic,
      seeded: shouldSeed,
    });
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    instance.logger.info('server_shutdown_initiated', { signal });
    server.close(() => {
      instance.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void main().catch((err: unknown) => {
  process.stderr.write(
    `${JSON.stringify({
      level: 'error',
      message: 'server_boot_failed',
      timestamp: new Date().toISOString(),
      errorName: err instanceof Error ? err.name : 'UnknownError',
    })}\n`,
  );
  process.exit(1);
});
