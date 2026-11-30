---
name: Technical Conventions
description: Code standards, patterns, and architectural decisions for Necrolink
inclusion: always
---

# 🛠️ Technical Conventions

## Architecture Overview

```
┌─────────────────────────────────────────┐
│         Next.js Frontend                │
│  (React, TypeScript, Tailwind)          │
└──────────────┬──────────────────────────┘
               │
┌──────────────▼──────────────────────────┐
│       API Routes (Node.js)              │
│  /api/extract   - Pull links from docs  │
│  /api/check     - Classify link health  │
│  /api/resurrect - Fetch archive URLs    │
│  /api/export    - Generate fixed doc    │
└──────────────┬──────────────────────────┘
               │
      ┌────────┴────────┐
      │                 │
┌─────▼─────┐    ┌──────▼──────┐
│  Wayback  │    │   kiro    │
│  Machine  │    │  (Zombie    │
│    API    │    │  Detection) │
└───────────┘    └─────────────┘
```

## File Structure

```
necrolink/
├── .kiro/
│   ├── steering/          # Product and technical guidance
│   ├── specs/             # Feature specifications
│   ├── hooks/             # Automated workflows
│   └── mcp-servers/       # Custom Wayback Machine MCP server
├── src/
│   ├── app/               # Next.js App Router
│   │   ├── page.tsx       # Upload interface
│   │   ├── graveyard/     # Results view
│   │   └── api/           # API routes
│   ├── lib/
│   │   ├── extractors/    # PDF, MD, HTML parsers
│   │   ├── checkers/      # Link classification logic
│   │   ├── wayback/       # Internet Archive client
│   │   ├── zombie/        # AI content comparison
│   │   └── exporters/     # Document reconstruction
│   ├── components/        # React components
│   └── types/             # TypeScript definitions
├── tests/
│   ├── unit/              # Pure function tests
│   ├── integration/       # API route tests
│   └── property/          # Property-based tests
└── public/                # Static assets
```

## TypeScript Standards

### Strict Mode Always
```typescript
// tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

### Type Everything
- No `any` types except in explicit deserializer boundaries
- Use discriminated unions for variants
- Prefer interfaces for public contracts, types for internal shapes

### Core Types
```typescript
// src/types/link.ts
export type LinkStatus = 'ghost' | 'zombie' | 'living';

export interface Link {
  url: string;
  text: string;
  position: Position; // where in the document
  status: LinkStatus;
  error?: string;
  archived?: ArchivedSnapshot;
  zombie?: ZombieReport;
}

export interface Position {
  page?: number; // for PDFs
  line?: number; // for text formats
  offset: number; // character offset
}

export interface ArchivedSnapshot {
  url: string;
  timestamp: string; // ISO 8601
  closest: boolean; // is this the closest to citation date?
}

export interface ZombieReport {
  reason: string; // human-readable explanation
  confidence: number; // 0-1
  diff: ContentDiff;
}

export interface ContentDiff {
  titleChanged: boolean;
  bodyChanged: boolean;
  domainTakeover: boolean;
  redirectTarget?: string;
}
```

## Error Handling

### Use Result Types
```typescript
// src/lib/result.ts
export type Result<T, E = Error> = 
  | { ok: true; value: T }
  | { ok: false; error: E };

// Usage
export async function checkLink(url: string): Promise<Result<LinkStatus>> {
  try {
    const response = await fetch(url);
    return { ok: true, value: classifyResponse(response) };
  } catch (error) {
    return { ok: false, error: error as Error };
  }
}
```

### Never Swallow Errors Silently
- Log all errors with context
- Return meaningful error messages to users
- Use structured logging (JSON)

## API Route Conventions

### Standard Response Shape
```typescript
// Success
{
  "success": true,
  "data": { /* result */ }
}

// Error
{
  "success": false,
  "error": {
    "code": "WAYBACK_TIMEOUT",
    "message": "Internet Archive is temporarily unavailable",
    "retryable": true
  }
}
```

### Rate Limiting
- Implement per-IP rate limiting on all API routes
- Return 429 with `Retry-After` header
- Use exponential backoff for external API calls

### Validation
- Validate all inputs with Zod schemas
- Return 400 with specific field errors
- Never trust client data

## Streaming Results (Critical for UX)

Serverless functions have time limits. Don't wait for all links to finish.

**Stream results as each link completes:**

```typescript
// app/api/check/route.ts
export async function POST(request: Request) {
  const { links } = await request.json();
  
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const limit = pLimit(10); // max 10 concurrent checks
      
      const promises = links.map((link) =>
        limit(async () => {
          const result = await checkLink(link);
          const chunk = encoder.encode(
            `data: ${JSON.stringify(result)}\n\n`
          );
          controller.enqueue(chunk);
        })
      );
      
      await Promise.all(promises);
      controller.close();
    },
  });
  
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

**On the client, update UI as tombstones arrive:**

```typescript
// Tombstones appear one by one in the graveyard
const eventSource = new EventSource('/api/check');
eventSource.onmessage = (event) => {
  const result = JSON.parse(event.data);
  setLinks((prev) => [...prev, result]);
  // Animate tombstone rising from ground
};
```

## Testing Strategy

### Vitest for Unit Tests
Fast, ESM-native, better DX than Jest for Vite/Next.js projects:

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

### Property-Based Testing for Parsers
Use `fast-check` for URL normalization, date extraction, and document reconstruction:

```typescript
// tests/property/url-normalization.test.ts
import fc from 'fast-check';

test('URL normalization is idempotent', () => {
  fc.assert(
    fc.property(fc.webUrl(), (url) => {
      const once = normalizeUrl(url);
      const twice = normalizeUrl(once);
      expect(once).toBe(twice);
    })
  );
});

test('normalized URLs preserve domain and path', () => {
  fc.assert(
    fc.property(fc.webUrl(), (url) => {
      const normalized = normalizeUrl(url);
      const original = new URL(url);
      const result = new URL(normalized);
      expect(result.hostname).toBe(original.hostname);
      expect(result.pathname).toBe(original.pathname);
    })
  );
});
```

### Unit Tests for Business Logic
- Test each link checker independently
- Mock external APIs (Wayback, kiro)
- Aim for 80%+ coverage on `src/lib/`

### Integration Tests for API Routes
- Test the full request/response cycle
- Use real sample documents
- Verify error handling paths

## Performance Requirements

### Response Time Targets
- Upload acceptance: < 500ms
- Link extraction: < 2s per document
- Link checking: < 100ms per URL (with concurrency)
- Zombie detection: < 3s per suspicious link
- Document export: < 1s

### Concurrency
- Check links in parallel (max 10 concurrent)
- Pace Wayback requests: 12 a minute, burst of 5, one shared limiter (see api-guidelines.md)
- Batch zombie detection queries

### Caching
- Cache Wayback CDX lookups for 24 hours
- Cache link health checks for 1 hour
- Cache zombie reports for 24 hours
- In-memory `TtlCache` only (size-capped, per server process); no Redis

## Code Style

### Formatting
- Prettier with default settings
- 2-space indentation
- Single quotes for strings
- Trailing commas

### Naming
- Components: PascalCase (`GraveyardView.tsx`)
- Functions: camelCase (`checkLinkHealth()`)
- Constants: SCREAMING_SNAKE_CASE (`MAX_CONCURRENT_CHECKS`)
- Files: kebab-case for non-components (`url-parser.ts`)

### Component Patterns
```typescript
// Use composition over complex props
function GraveyardCard({ link }: { link: Link }) {
  return (
    <Card>
      <LinkIcon status={link.status} />
      <LinkDetails link={link} />
      <LinkActions link={link} />
    </Card>
  );
}

// Keep components small and focused
// If a component is > 150 lines, split it
```

## Git Workflow

### Commit Messages
Follow conventional commits:
```
feat(extraction): add PDF link parser
fix(wayback): handle CDX API timeouts
docs(readme): update setup instructions
test(zombie): add property tests for content diff
```

### Branches
- `main`: always deployable
- `feature/*`: new features
- `fix/*`: bug fixes
- `docs/*`: documentation only

### Important: Hackathon Rules
- All commits must be after Oct 30, 2026 (Kiroween 2026 submission period: Oct 30 – Dec 4, 2026)
- Commit `.kiro/` directory (don't add to `.gitignore`)
- Keep commit history clean and meaningful

## Environment Variables

All optional: the app runs without any. `.env.example` lists them; copy it to
`.env.local` (never commit `.env.local`).

```bash
KIRO_API_KEY=             # AI comparison for unclear zombie cases
KIRO_API_BASE_URL=        # with the key; without both, text comparison decides
# KIRO_MODEL=kiro/auto
# WAYBACK_MAX_PER_MINUTE=12
# WAYBACK_BURST=5
```

Tests only: `LOG_IN_TESTS=1` shows logs, `NETWORK_TESTS=1` runs `tests/network`
against the live Wayback Machine.

## Deployment

Deploy to **Vercel** (import the GitHub repository; add the Kiro variables
under Settings → Environment Variables if wanted). Results stream from
`/api/check` for up to 300 seconds (`maxDuration`).

There is no AWS requirement. Amplify Hosting documents Next.js only up to 15
and this app uses Next.js 16, so it isn't used.

The app must stay free and running until Jan 29, 2027, 1:00 PM Pacific, and
work without the Kiro API.

## Monitoring and Logging

### Log Structured Data
```typescript
// One JSON line per event; never filenames, document text or cited URLs
log.info('check.finished', { total, living, ghost, lost, zombie, error, ms, p50, p95, p99 });
```

### Track Key Metrics
- Links checked per document (histogram)
- Ghost/zombie/living ratio (percentage)
- Wayback API latency (percentiles)
- Zombie detection accuracy (user feedback)

## Security Checklist

- [ ] Validate all file uploads (type, size)
- [ ] Sanitize URLs before checking
- [ ] Rate limit all endpoints
- [ ] Use HTTPS everywhere
- [ ] Set security headers (CSP, X-Frame-Options)
- [ ] Don't log sensitive data
- [ ] Expire uploaded files after 24 hours

---

**Remember**: We're building for a hackathon demo, but write production-quality code. The judges will read this, and the write-up should show we thought about edge cases, testing, and deployment.