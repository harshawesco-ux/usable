import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { buildConfig } from 'payload';
import { Settings, usableCollections } from '../db/payload/collections';
import { workspaceEndpoints } from './payload/workspace-endpoints';

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET?.trim() ?? '',
  serverURL: process.env.PAYLOAD_PUBLIC_URL || '',
  admin: {
    user: 'users',
    importMap: { baseDir: dirname, importMapFile: path.resolve(dirname, 'app/(payload)/admin/importMap.js') },
  },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URI, connectionTimeoutMillis: 5000 },
    schemaName: 'usable_payload',
    disableCreateDatabase: true,
    push: false,
    migrationDir: path.resolve(dirname, 'payload/migrations'),
  }),
  editor: lexicalEditor(),
  graphQL: { disable: true },
  collections: [{ slug: 'users', auth: true, fields: [] }, ...usableCollections],
  globals: [Settings],
  endpoints: workspaceEndpoints,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
});
