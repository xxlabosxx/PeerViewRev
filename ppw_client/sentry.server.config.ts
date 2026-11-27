import * as Sentry from '@sentry/nextjs';
import { isValidDsn } from './src/lib/telemetry';

const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
const dsnValida = isValidDsn(dsn);

Sentry.init({
  dsn: dsnValida ? dsn : undefined,
  enabled: dsnValida,
  environment: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV || 'development',
  release: 'peerviewrev-client@1.0.0',
  tracesSampleRate: 1.0,
  attachStacktrace: true,
});
