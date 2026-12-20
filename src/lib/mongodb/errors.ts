export function sanitizeMongoError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Could not reach MongoDB.";
  const redacted = message.replace(
    /mongodb(?:\+srv)?:\/\/\S+/gi,
    "mongodb://[redacted]",
  );

  if (/authentication failed|bad auth/i.test(redacted)) {
    return "MongoDB rejected the username or password.";
  }

  if (
    /ENOTFOUND|querySrv|ECONNREFUSED|timed out|Server selection|MongoNetworkError/i.test(
      redacted,
    )
  ) {
    return "Could not reach MongoDB. Check the connection settings and that this network is allowed to access the cluster.";
  }

  if (/not configured/i.test(redacted)) {
    return redacted;
  }

  return redacted.slice(0, 280);
}
