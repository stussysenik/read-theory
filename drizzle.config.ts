import type { Config } from 'drizzle-kit';

/**
 * Turso is optional in this prototype. When the two env vars are present, this
 * pushes the same schema the device uses to the cloud:
 *
 *   TURSO_DATABASE_URL=libsql://… TURSO_AUTH_TOKEN=… npm run db:push
 *
 * The device never reads this file — expo-sqlite applies ./src/db/migrations.ts.
 */
export default {
  dialect: 'turso',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL ?? '',
    authToken: process.env.TURSO_AUTH_TOKEN,
  },
} satisfies Config;
