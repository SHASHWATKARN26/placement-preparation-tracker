import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '127.0.0.1',
    databasePath: env.DATABASE_PATH ? path.resolve(env.DATABASE_PATH) : path.join(root, 'data', 'tracker.db'),
    publicDir: path.join(root, 'public'),
    production: env.NODE_ENV === 'production',
    sampleAccounts: env.ENABLE_SAMPLE_ACCOUNTS !== 'false',
    trustProxy: env.TRUST_PROXY === 'true',
    clientIpHeader: env.CLIENT_IP_HEADER?.toLowerCase() || null,
    demoServer: env.DEMO_SERVER === 'true',
    sessionDays: 14,
  };
}
