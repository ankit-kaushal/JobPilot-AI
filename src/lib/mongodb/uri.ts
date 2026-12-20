type EnvSource = Record<string, string | undefined>;

export function buildUriFromParts(env: EnvSource = process.env): string | null {
  const user = env.DB_USERNAME;
  const pass = env.DB_PASSWORD;
  const cluster = env.DB_CLUSTER;
  const dbName = env.DB_NAME;

  if (user && pass && cluster && dbName) {
    return `mongodb+srv://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${cluster}.s7w4ras.mongodb.net/${dbName}?retryWrites=true&w=majority&appName=${cluster}`;
  }

  return null;
}

export function getMongoUri(env: EnvSource = process.env): string | null {
  const direct = env.MONGODB_URI?.trim();
  if (direct) return direct;
  return buildUriFromParts(env);
}
