const env = process.env;

export const config = {
  port: Number(env.PORT || 4000),
  databaseUrl: env.DATABASE_URL || 'postgres://studio:studio@localhost:5432/studio',
  jwtSecret: env.JWT_SECRET || 'dev-only-change-me',
  corsOrigin: (env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:8080').split(','),
  adminName: env.ADMIN_NAME || 'Studio Admin',
  adminEmail: (env.ADMIN_EMAIL || 'admin@example.com').toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD || 'ChangeMe123!',
  brandName: env.BRAND_NAME || 'Apple iOS Apps',
  // AI assistant: uses Claude when ANTHROPIC_API_KEY is set, otherwise a rule-based fallback.
  aiEnabled: Boolean(env.ANTHROPIC_API_KEY),
  aiModel: env.AI_MODEL || 'claude-opus-5-5',
};

if (config.jwtSecret === 'dev-only-change-me' && env.NODE_ENV === 'production') {
  console.warn('[config] JWT_SECRET is not set — set a strong secret in .env for production.');
}
