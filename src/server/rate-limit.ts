interface RateEntry {
  timestamps: number[];
}

const buckets = new Map<string, RateEntry>();

export function checkRateLimit(
  key: string,
  maxRequests = 18,
  windowMs = 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= maxRequests) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, entry);
    return { allowed: false, retryAfterSec };
  }

  if (buckets.size > 2000) {
    for (const [bucketKey, bucketVal] of buckets.entries()) {
      const latest = bucketVal.timestamps[bucketVal.timestamps.length - 1] ?? 0;
      if (latest <= cutoff) {
        buckets.delete(bucketKey);
      }
    }
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);
  return { allowed: true, retryAfterSec: 0 };
}
