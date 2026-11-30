/**
 * Requests per client IP in a fixed time window, kept in memory. Each server
 * instance counts on its own, which is enough to stop one client flooding other sites through us.
 */

export interface IpLimiter {
  /** True if this IP may make another request now (and counts it). */
  allow(ip: string): boolean;
  /** Seconds until this IP may try again. */
  retryAfter(ip: string): number;
}

const MAX_TRACKED = 10_000;

export function createIpLimiter(max: number, windowMs: number, now: () => number = Date.now): IpLimiter {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return {
    allow(ip) {
      const time = now();
      let entry = windows.get(ip);
      if (!entry || entry.resetAt <= time) {
        // Drop finished windows before tracking a new IP, so memory stays bounded
        if (windows.size >= MAX_TRACKED) {
          for (const [key, value] of windows) if (value.resetAt <= time) windows.delete(key);
          if (windows.size >= MAX_TRACKED) windows.delete(windows.keys().next().value as string);
        }
        entry = { count: 0, resetAt: time + windowMs };
        windows.set(ip, entry);
      }
      entry.count++;
      return entry.count <= max;
    },
    retryAfter(ip) {
      const entry = windows.get(ip);
      return entry ? Math.max(1, Math.ceil((entry.resetAt - now()) / 1000)) : 0;
    },
  };
}

/** The caller's IP: the first X-Forwarded-For hop (set by the host's proxy), else X-Real-IP. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || request.headers.get('x-real-ip')?.trim() || 'unknown';
}
