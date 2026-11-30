---
name: API Usage Guidelines
description: Rate limits, caching strategies, and best practices for external APIs (Wayback Machine, kiro)
inclusion: always
---

# 🌐 API Usage Guidelines

## Internet Archive Wayback Machine

The Wayback Machine is a public resource. We must use it respectfully.

### CDX Server API

**Endpoint**: `http://web.archive.org/cdx/search/cdx`

The CDX (Capture Index) API returns metadata about archived snapshots without fetching full pages.

#### Query Parameters
```typescript
interface CDXQuery {
  url: string;           // URL to search (supports wildcards)
  matchType?: 'exact' | 'prefix' | 'host' | 'domain';
  limit?: number;        // Max results (default: unlimited)
  from?: string;         // Start timestamp (YYYYMMDDhhmmss)
  to?: string;           // End timestamp (YYYYMMDDhhmmss)
  filter?: string;       // Filter by status code, mimetype, etc.
  output?: 'json';       // Response format
  fl?: string;           // Fields to return (comma-separated)
}
```

#### Example Request
```typescript
const cdxUrl = new URL('http://web.archive.org/cdx/search/cdx');
cdxUrl.searchParams.set('url', 'example.com/page.html');
cdxUrl.searchParams.set('matchType', 'exact');
cdxUrl.searchParams.set('output', 'json');
cdxUrl.searchParams.set('fl', 'timestamp,original,statuscode,mimetype');
cdxUrl.searchParams.set('limit', '10');

const response = await fetch(cdxUrl.toString());
const snapshots = await response.json();
```

#### Example Response
```json
[
  ["timestamp", "original", "statuscode", "mimetype"],
  ["20230615120000", "http://example.com/page.html", "200", "text/html"],
  ["20230501080000", "http://example.com/page.html", "200", "text/html"],
  ["20221215160000", "http://example.com/page.html", "200", "text/html"]
]
```

#### Constructing Wayback URLs
Once you have a timestamp, construct the archived page URL:
```typescript
function getWaybackUrl(originalUrl: string, timestamp: string): string {
  return `https://web.archive.org/web/${timestamp}/${originalUrl}`;
}

// Example
getWaybackUrl('example.com/page.html', '20230615120000')
// => 'https://web.archive.org/web/20230615120000/example.com/page.html'
```

### Rate Limits

The Internet Archive doesn't publish limits, and it refuses connections for
several minutes when a client goes too fast. We were blocked at 5 requests a
second, and again by bursts of about 8, while testing.

- **12 requests a minute**, with a **burst of 5**, for CDX lookups and archived
  page downloads together (`WAYBACK_MAX_PER_MINUTE`, `WAYBACK_BURST`)
- **One limiter per server process** (`sharedLimiter`, a `TokenBucketLimiter`
  in `src/lib/wayback/cdx.ts`): every request to web.archive.org goes through it
- **Circuit breaker**: after a refused connection or a 429, stop contacting the
  Archive for 5 minutes (`wayback.blocked` log) instead of extending the block

```typescript
// src/lib/wayback/cdx.ts
export const sharedLimiter: SlotLimiter = new TokenBucketLimiter(WAYBACK_MAX_PER_MINUTE, WAYBACK_BURST);
```

### Caching Strategy

**Cache CDX lookups aggressively**: archived snapshots don't change.

All caches are in memory (`TtlCache` in `src/lib/wayback/cache.ts`: a TTL per
entry, a size cap, least recently used evicted first). Each server process has
its own; there is no Redis. Misses are cached too (`null` = "looked, nothing there").

| Cache | Key | TTL |
|---|---|---|
| CDX lookups (`cdx.ts`) | `cdx:<url>:<citation day or latest>` | 24 hours |
| Link health (`check-link.ts`) | the URL | 1 hour (pages may come back) |
| Zombie reports (`detector.ts`) | `zombie:<url>:<final url>:<snapshot timestamp>` | 24 hours |

Durations are in `CACHE_TTL_MS`. Hits and misses are logged in `cache.stats`
after each `/api/check`.

### Error Handling

#### Common Errors
- **404**: No snapshots found for this URL
- **429**: Rate limit exceeded
- **503**: Service temporarily unavailable
- **Timeout**: CDX query took too long

#### Retry Strategy
```typescript
async function fetchWithRetry(
  url: string,
  maxRetries = 3
): Promise<Response> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(url, { 
        signal: AbortSignal.timeout(10000) // 10s timeout
      });
      
      if (response.status === 429 || response.status === 503) {
        const retryAfter = response.headers.get('Retry-After');
        const delay = retryAfter 
          ? parseInt(retryAfter) * 1000 
          : Math.pow(2, attempt) * 1000; // exponential backoff
        
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      return response;
    } catch (error) {
      if (attempt === maxRetries - 1) throw error;
      await new Promise(resolve => 
        setTimeout(resolve, Math.pow(2, attempt) * 1000)
      );
    }
  }
  
  throw new Error('Max retries exceeded');
}
```

### Finding the Closest Snapshot

When a citation includes a date, find the snapshot closest to that date:

```typescript
interface Snapshot {
  timestamp: string; // YYYYMMDDhhmmss
  url: string;
  statusCode: string;
  mimeType: string;
}

function findClosestSnapshot(
  snapshots: Snapshot[],
  citationDate: Date
): Snapshot | null {
  if (snapshots.length === 0) return null;
  
  const targetTimestamp = formatDate(citationDate); // to YYYYMMDDhhmmss
  
  return snapshots
    .filter(s => s.statusCode === '200')
    .reduce((closest, current) => {
      const currentDiff = Math.abs(
        parseInt(current.timestamp) - parseInt(targetTimestamp)
      );
      const closestDiff = Math.abs(
        parseInt(closest.timestamp) - parseInt(targetTimestamp)
      );
      return currentDiff < closestDiff ? current : closest;
    });
}
```

## Zombie Detection: No AI API

Zombie detection compares the archived and current page text locally
(`src/lib/zombie/`). The app calls no AI API, needs no API key and costs
nothing to run. Do not add one back without asking: the app must keep working
for judges with no paid services.

- Only check links that are **suspicious** (redirects, different domain)
- Strong signals first (parked page, new spam terms), then text similarity
- Uncertain cases get a cautious verdict (confidence 0.55)
- Reports are cached for 24 hours

## Content Fetching Best Practices

### User-Agent

Always identify yourself when scraping:
```typescript
const headers = {
  'User-Agent': 'Necrolink/0.1.0 (link rot checker; +https://github.com/oscaroguledo/Necrolink)'
};
```

### Respect robots.txt

```typescript
import { isAllowed } from 'robots-txt-guard';

async function canFetch(url: string): Promise<boolean> {
  const robotsTxt = await fetchRobotsTxt(url);
  return isAllowed(robotsTxt, 'Necrolink', url);
}
```

### Timeout All Requests

Never wait forever for a dead page:
```typescript
const response = await fetch(url, {
  signal: AbortSignal.timeout(8000), // 8 seconds max
  headers: {
    'User-Agent': USER_AGENT
  }
});
```

### Handle Redirects

```typescript
const response = await fetch(url, {
  redirect: 'follow', // follow up to 20 redirects
  signal: AbortSignal.timeout(8000)
});

const finalUrl = response.url; // where we ended up
const wasRedirected = finalUrl !== url;
```

## Monitoring and Logging

Use `log` from `src/lib/logger.ts`: one JSON line per event. **Never log
filenames, document text or cited URLs** (steering/working-with-existing-code.md).

### Log API Calls
```typescript
log.info('wayback.query', { cached: false, found: result !== null, snapshots, latencyMs });
```

### Track Failures
```typescript
log.warn('wayback.blocked', { minutes: 5 }); // the circuit breaker opened
```

A 429 or refused connection opens the circuit breaker (see Rate Limits); log
the status code and retry count, never the URL.

---

**Remember**: These are public APIs. Be respectful with request rates, cache aggressively, and always identify yourself with a proper User-Agent. The Internet Archive is doing humanity a service — don't abuse it.