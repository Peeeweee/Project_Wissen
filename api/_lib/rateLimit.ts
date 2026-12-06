/**
 * Lightweight in-memory sliding-window rate limiter compatible with
 * both Vercel Edge and Node serverless runtimes.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const existing = buckets.get(params.key);

  // Opportunistic cleanup to avoid unbounded memory growth
  if (buckets.size > 2000) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  if (!existing || existing.resetAt <= now) {
    buckets.set(params.key, {
      count: 1,
      resetAt: now + params.windowMs,
    });
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - 1),
      retryAfterSeconds: 0,
    };
  }

  if (existing.count >= params.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - existing.count),
    retryAfterSeconds: 0,
  };
}

export function getClientIpFromHeaders(
  headers: Headers | Record<string, string | string[] | undefined>
): string {
  const read = (name: string): string => {
    if (headers instanceof Headers) {
      return headers.get(name) || '';
    }
    const val = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(val) ? val[0] || '' : val || '';
  };

  const xff = read('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  const realIp = read('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}
