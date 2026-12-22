/** Starting point for payload.config.ts. Adjust the database adapter to the one you chose (Postgres shown). */
import { buildConfig } from 'payload';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { Settings, usableCollections } from './collections';

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || '',
  db: postgresAdapter({ pool: { connectionString: process.env.DATABASE_URI || '' } }),
  editor: lexicalEditor(),
  collections: [{ slug: 'users', auth: true, fields: [] }, ...usableCollections],
  globals: [Settings],
});
