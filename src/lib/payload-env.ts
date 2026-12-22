/** Server-side configuration check; never serialize database credentials. */
export function isPayloadConfigured() {
  return Boolean(process.env.DATABASE_URI?.trim() && (process.env.PAYLOAD_SECRET?.trim().length ?? 0) >= 32);
}
