interface RateLimitBucket {
  timestamps: number[];
}

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, RateLimitBucket>();

function pruneStaleBuckets(nowMs: number, maxWindowMs: number) {
  if (buckets.size < MAX_BUCKETS) return;
  const staleCutoff = nowMs - maxWindowMs;
  for (const [key, bucket] of buckets.entries()) {
    const latest = bucket.timestamps[bucket.timestamps.length - 1] ?? 0;
    if (latest <= staleCutoff) {
      buckets.delete(key);
    }
  }
  // Hard cap fallback: evict oldest inserted keys if still above cap
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  pruneStaleBuckets(nowMs, Math.max(windowMs, 60_000));
  const cutoff = nowMs - windowMs;
  const existing = buckets.get(key) ?? { timestamps: [] };
  const recent = existing.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    buckets.set(key, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(nowMs);
  buckets.set(key, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}
