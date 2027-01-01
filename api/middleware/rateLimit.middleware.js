const scopes = new Map();

const prune = (entries, cutoff) => {
  while (entries.length > 0 && entries[0] < cutoff) entries.shift();
};

// Small in-memory sliding-window limiter. Good enough for a single API process;
// swap for a shared store (Redis) when running multiple instances.
export const createRateLimit = ({
  scope = "default",
  windowMs = 60 * 60 * 1000,
  max = 5,
  message = "Too many requests. Please try again later.",
  key = (req) => req.ip || req.socket?.remoteAddress || "unknown",
} = {}) => {
  if (!scopes.has(scope)) scopes.set(scope, new Map());
  const buckets = scopes.get(scope);
  return (req, res, next) => {
    const bucketKey = key(req);
    const now = Date.now();
    const cutoff = now - windowMs;
    const entries = buckets.get(bucketKey) || [];

    prune(entries, cutoff);

    if (entries.length >= max) {
      const retryAfter = Math.ceil((entries[0] + windowMs - now) / 1000);
      res.set("Retry-After", String(Math.max(retryAfter, 1)));
      return res.status(429).json({
        success: false,
        statusCode: 429,
        message,
      });
    }

    entries.push(now);
    buckets.set(bucketKey, entries);

    // Opportunistic cleanup so the map does not grow forever.
    if (buckets.size > 5000) {
      for (const [storedKey, stored] of buckets) {
        prune(stored, cutoff);
        if (stored.length === 0) buckets.delete(storedKey);
      }
    }

    return next();
  };
};

export const resetRateLimits = () => {
  for (const buckets of scopes.values()) buckets.clear();
};
