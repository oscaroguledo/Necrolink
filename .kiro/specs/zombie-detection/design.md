# Zombie Detection (Content Comparison): Design

**Status**: Implemented  
**Created**: 2026-11-12  
**Owner**: Core Team  
**Changed**: 2026-11-29: the AI stage (Kiro API) was removed; uncertain cases get a cautious heuristic verdict (see Stage 2).

---

## Design

### Architecture Overview

```
┌─────────────────────────────────────────────┐
│  Input: Suspicious Link from Check          │
│  (redirected, title changed, etc.)          │
└──────────────┬──────────────────────────────┘
               │
               ▼
┌──────────────────────────────────────────────┐
│  Stage 1: Quick Similarity Check             │
│  - Compare title tags                        │
│  - Compare domains                           │
│  - Word overlap or embedding similarity      │
└──────────────┬───────────────────────────────┘
               │
       ┌───────┴────────┐
       │                │
       ▼                ▼
   ┌────────┐      ┌─────────────┐
   │ Clearly│      │ Suspicious  │
   │ Living │      │ (proceed to │
   │ (skip) │      │  Stage 2)   │
   └────────┘      └──────┬──────┘
                          │
                          ▼
              ┌────────────────────────┐
              │ Fetch Both Pages:      │
              │ 1. Archived (Wayback)  │
              │ 2. Current (live)      │
              └──────────┬─────────────┘
                         │
                         ▼
              ┌────────────────────────┐
              │ Extract Main Content   │
              │ (@mozilla/readability) │
              │ Strip ads, nav, footer │
              └──────────┬─────────────┘
                         │
                         ▼
              ┌────────────────────────┐
              │ Stage 2: Uncertain     │
              │ cautious verdict from  │
              │ text that survived     │
              └──────────┬─────────────┘
                         │
                 ┌───────┴────────┐
                 │                │
                 ▼                ▼
            ┌─────────┐      ┌─────────┐
            │ Living  │      │ Zombie  │
            │ (minor  │      │ (major  │
            │ changes)│      │ changes)│
            └─────────┘      └─────────┘
```

### Stage 1: Quick Similarity Check

**Goal**: Decide the obvious cases quickly and with high confidence

```typescript
interface QuickCheckResult {
  isLikelySame: boolean;
  reason: string;
  confidence: number;
}

async function quickSimilarityCheck(
  originalUrl: string,
  currentUrl: string,
  archivedTitle: string,
  currentTitle: string
): Promise<QuickCheckResult> {
  // 1. Domain changed?
  const origDomain = new URL(originalUrl).hostname;
  const currDomain = new URL(currentUrl).hostname;
  
  if (origDomain !== currDomain) {
    return {
      isLikelySame: false,
      reason: 'Domain changed',
      confidence: 0.9
    };
  }
  
  // 2. Title completely different?
  const titleSimilarity = calculateStringSimilarity(
    archivedTitle,
    currentTitle
  );
  
  if (titleSimilarity < 0.3) {
    return {
      isLikelySame: false,
      reason: 'Title drastically changed',
      confidence: 0.8
    };
  }
  
  // 3. Title mostly the same?
  if (titleSimilarity > 0.8) {
    return {
      isLikelySame: true,
      reason: 'Title similar',
      confidence: 0.7
    };
  }
  
  // Uncertain - stage 2 decides
  return {
    isLikelySame: false,
    reason: 'Uncertain, needs deeper check',
    confidence: 0.5
  };
}

// Simple string similarity (Jaccard index on words)
function calculateStringSimilarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\s+/));
  const wordsB = new Set(b.toLowerCase().split(/\s+/));
  
  const intersection = new Set(
    [...wordsA].filter(word => wordsB.has(word))
  );
  const union = new Set([...wordsA, ...wordsB]);
  
  return intersection.size / union.size;
}
```

### Stage 2: Uncertain Cases

_Changed 2026-11-29: this stage used to ask the Kiro API. The AI was removed, so the
app needs no API key and costs nothing to run._

When the quick check is inconclusive (similarity between 0.1 and 0.5), the verdict
comes from how much of the original text survived (`detector.ts`):

- similarity below 0.3 → zombie: "Much of the original text is no longer on the page"
- otherwise → living: "The page has changed, but much of the original text is still there"
- confidence 0.55 either way, so the card makes clear it is a judgment call

Strong signals (parked page, new spam terms) are checked before this and always win.

### Content Extraction with Readability

**Goal**: Extract main article content, strip navigation/ads

```typescript
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';

async function extractMainContent(
  html: string,
  url: string
): Promise<{ title: string; content: string }> {
  const dom = new JSDOM(html, { url });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();
  
  if (!article) {
    // Fallback: extract <body> text
    return {
      title: dom.window.document.title || '',
      content: dom.window.document.body.textContent || '',
    };
  }
  
  return {
    title: article.title,
    content: article.textContent,
  };
}
```

### Fetching Archived Pages

```typescript
async function fetchArchivedPage(
  waybackUrl: string
): Promise<string> {
  // Wayback returns page with their banner/toolbar
  // Need to extract the original content
  
  const response = await fetch(waybackUrl, {
    headers: {
      'User-Agent': 'Necrolink/0.1.0 (Link checker)',
    },
    signal: AbortSignal.timeout(10000),
  });
  
  if (!response.ok) {
    throw new Error(`Failed to fetch archived page: ${response.status}`);
  }
  
  let html = await response.text();
  
  // Remove Wayback Machine toolbar/banner
  html = removeWaybackToolbar(html);
  
  return html;
}

function removeWaybackToolbar(html: string): string {
  // Wayback injects toolbar - remove it
  return html
    .replace(/<!-- BEGIN WAYBACK TOOLBAR INSERT -->.*?<!-- END WAYBACK TOOLBAR INSERT -->/gs, '')
    .replace(/<script.*?src=".*?web\.archive\.org.*?<\/script>/gi, '');
}
```

---

## API Design

### Endpoint: POST /api/zombie

**Request Body**:
```json
{
  "linkId": "link_123",
  "originalUrl": "https://example.com/page",
  "currentUrl": "https://example.com/page",
  "archivedUrl": "https://web.archive.org/web/20230101/https://example.com/page",
  "archivedDate": "2023-01-01T00:00:00Z"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "isZombie": true,
    "confidence": 0.95,
    "reason": "Domain was taken over by a parking page with ads",
    "changes": {
      "titleChanged": true,
      "contentDrift": "complete",
      "possibleTakeover": true
    },
    "archivedSnapshot": {
      "title": "Research Paper Title",
      "contentPreview": "Abstract: This paper discusses..."
    },
    "currentPage": {
      "title": "Domain For Sale",
      "contentPreview": "This domain is for sale. Buy now..."
    }
  }
}
```

---

## Cost

No paid API: zombie detection downloads two pages (current and archived) and
compares their text locally.

---

## Dependencies

```json
{
  "@mozilla/readability": "^0.5.0",
  "jsdom": "^23.0.0"
}
```
