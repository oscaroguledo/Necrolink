# 🎯 Kiro Development Workflow

This project was built for Kiroween 2026 using Kiro's development workflow and capabilities. This document provides an honest account of how Kiro was used throughout the project.

## 📋 Specs (.kiro/specs/)

Necrolink was built spec-first using Kiro's structured specification format. Each feature folder contains requirements, design, and implementation tasks:

### Link Extraction (`link-extraction/`)
**Purpose**: Parse PDF, Markdown, and HTML documents to extract all URLs with their context (anchor text, position, citation dates).

- `requirements.md`: Extract links from multiple formats with deterministic IDs, detect citation dates near links, preserve document structure for export
- `design.md`: Three separate extractors sharing a common interface, ID generation using `link_N` format, citation date patterns using regex
- `tasks.md`: 11 tasks covering PDF parsing (pdf.js), Markdown parsing (remark), HTML parsing (cheerio), URL normalization, citation date extraction

**Status**: ✅ Complete (576 tests pass)

### Link Checking (`link-checking/`)
**Purpose**: Classify each extracted link as 👻 ghost (dead), 🕯️ living (healthy), 🧟 zombie (content changed), or 🪦 lost soul (unrecoverable).

- `requirements.md`: Fetch each URL, classify based on status code/redirects/content, query Wayback Machine for archived copies, detect suspicious patterns
- `design.md`: Safe-fetch with SSRF protection, zombie detection logic (domain takeovers, redirects to login/homepage), rate-limited Wayback integration
- `tasks.md`: 8 tasks including HTTP client with timeout/redirect handling, status classification, Wayback CDX queries, zombie heuristics

**Status**: ✅ Complete

### Zombie Detection (`zombie-detection/`)
**Purpose**: Compare archived and current page content to detect "zombie links" — URLs that still load but show different content.

- `requirements.md`: Fetch both archived and current versions, extract main content, compare using text similarity, explain changes clearly
- `design.md`: Text extraction from HTML, TF-IDF similarity scoring, confidence scoring (a Kiro API stage for unclear cases was later removed)
- `tasks.md`: 6 tasks covering HTML content extraction, similarity algorithms, Kiro API integration, caching strategy (the Kiro API task was later removed)

**Status**: ✅ Complete

### Document Export (`document-export/`)
**Purpose**: Regenerate documents with dead links replaced by archive URLs and zombie/lost soul links annotated.

- `requirements.md`: Preserve original formatting exactly, replace only selected links, add footnotes for zombies and lost souls, generate PDF reports
- `design.md**: Position-based replacement strategy, format-specific exporters, resurrection report with before/after stats
- `tasks.md`: 7 tasks including Markdown regeneration, HTML regeneration, PDF overlay generation, zip export with report

**Status**: ✅ Complete

### How Specs Guided Development

Each spec started as a requirements document defining the problem and acceptance criteria. The design doc mapped out the technical approach and key decisions. Tasks broke the work into concrete, testable steps.

The specs lived in `.kiro/specs/` from the beginning and were visible to Kiro throughout development. Kiro agents read the specs when implementing features, and the verify-after-task hook (see below) ensured each task passed all tests before moving on.

## 🧭 Steering Files (.kiro/steering/)

Steering docs provided consistent guardrails across all Kiro sessions. These were referenced by agents and enforced through hooks:

### `product-vision.md`
**Purpose**: Define the spooky resurrection theme and user experience principles.

Established the graveyard metaphor (👻 ghosts, 🧟 zombies, 🪦 lost souls, 🕯️ living links), tone and voice guidelines, and the non-destructive-by-default principle. This kept every UI component and API response consistent with the theme.

**Impact**: The graveyard interface, status emoji, and API response shapes all trace back to this doc.

### `technical-conventions.md`
**Purpose**: Set coding standards and architectural patterns.

Defined TypeScript strict mode requirements, error handling with Result types, API response shapes, streaming results (critical for serverless time limits), testing strategy (Vitest + fast-check), and performance targets.

**Impact**: Every API route uses the standard response shape, all extractors return Result types, and property-based tests caught timestamp comparison bugs (see BUGS_FOUND.md).

### `api-guidelines.md`
**Purpose**: Internet Archive Wayback Machine best practices.

Documented CDX API query patterns, rate limiting strategy (5 req/sec, burst of 10), caching duration (7 days for CDX, 1 hour for health checks), retry logic with exponential backoff, and closest snapshot selection algorithm.

**Impact**: The rate limiter (`TokenBucketLimiter`) and circuit breaker were built directly from these specs. The Archive has never blocked our requests.

### `working-with-existing-code.md`
**Purpose**: Prevent bugs when extending existing modules.

Rules to never rewrite working code, never weaken tests to make them pass, and always read files before modifying them. Created after an earlier rewrite removed `isEvalSupported: false` from the PDF parser (CVE-2024-4367) and broke link ID determinism.

**Impact**: The verify-after-task hook (see below) enforces these rules by running the full suite after every change.

## 🪝 Agent Hooks (.kiro/hooks/)

Four hooks automated verification and kept the codebase consistent:

### `test-on-save.json` ✅
**Purpose**: Run affected tests when TypeScript files in `src/` are modified.

```json
{
  "trigger": { "type": "file", "pattern": "src/**/*.{ts,tsx}" },
  "action": { "type": "command", "command": "npx vitest run --changed --passWithNoTests" }
}
```

This hook was fixed during development (originally had invalid trigger format) and then actively used. It caught regressions immediately after edits.

### `lint-on-save.json` ✅
**Purpose**: Run ESLint on TypeScript files when they change, enforcing zero warnings.

```json
{
  "trigger": { "type": "file", "pattern": "src/**/*.{ts,tsx}" },
  "action": { "type": "command", "command": "npx eslint src --max-warnings 0" }
}
```

Created alongside test-on-save to maintain code quality.

### `verify-after-task.json` ✅
**Purpose**: Run full type-check, lint, and test suite after every spec task completion.

```json
{
  "trigger": "PostTaskExec",
  "action": {
    "command": "npx tsc --noEmit && npx tsc --noEmit -p tests && npx eslint src tests mcp-wayback --max-warnings 0 && npx vitest run"
  }
}
```

This hook implements the working-with-existing-code steering rule: a task cannot be marked complete if it breaks earlier work. It caught several cases where changes to one module broke another.

### `update-readme-on-spec-change.json` ⚙️
**Purpose**: Keep README in sync when specs are updated.

```json
{
  "trigger": "PostFileSave",
  "matcher": "\\.kiro/specs/.*\\.md$",
  "action": { "type": "agent", "prompt": "Review the spec change and update README.md..." }
}
```

This hook triggers an agent to review spec changes and update the README. Used occasionally when spec status changed.

### Honest Assessment

The file-based hooks (test-on-save, lint-on-save) were created and fixed early in development, then actively used. The verify-after-task hook ran after every spec task and caught integration issues. The update-readme hook was used less frequently but worked when needed.

All hooks are in Kiro's current format and appear in the Agent Hooks panel.

## 🤖 Kiro Workflows

Kiro's task workflows guided implementation:

### Task Plans (`.agents/tasks/`)
Kiro generated detailed implementation plans for each major component:

- `url-normalizer-plan.md`: Plan for URL normalization with property-based tests
- `markdown-extractor-plan.md`: Plan for Markdown link extraction using remark
- `html-extractor-plan.md`: Plan for HTML link extraction using cheerio
- `spec02-spec03-plan.md`: Combined plan for link checking and zombie detection
- `spec04-export-plan.md`: Plan for document regeneration and export

Each plan broke the work into steps, identified edge cases, and suggested test cases.

### Code Reviews (`.agents/tasks/`)
Kiro reviewed completed implementations:

- `url-normalizer-review.md`: Found the timestamp comparison bug (treating YYYYMMDDhhmmss strings as numbers)
- `markdown-extractor-review.md`: Verified citation date extraction and link ID generation

Reviews checked for missed requirements, edge cases, and test coverage.

### Real Impact

The plans saved significant time by thinking through edge cases up front. The reviews caught bugs before they reached production. The 2026-11-17 review document shows Kiro checking all extractors for consistency.

## 🔌 MCP Server (mcp-wayback/)

**Purpose**: Give Kiro the same Internet Archive tools the web app uses, so it can resurrect and inspect links during development.

### Three Tools

| Tool | What it does |
|---|---|
| `find_snapshot(url, date?)` | Find the Wayback Machine copy closest to a citation date, or the newest copy. Returns "lost soul" if never archived. |
| `list_snapshots(url, from?, to?, limit?)` | List distinct captures of a URL. Identical consecutive captures are merged, so each entry is a version that changed. |
| `check_link(url, cited?)` | Full Necrolink check: 🕯️ living, 👻 ghost, 🪦 lost soul, or 🧟 zombie, with reasoning and archived copy. |

### Implementation

The MCP server (`mcp-wayback/server.ts`, `tools.ts`) wraps the app's Wayback client (`src/lib/wayback/cdx.ts`) and link checker (`src/lib/checkers/`). It reuses all the same protections: SSRF checks, rate limiting (12/min, burst of 5), circuit breaker, and caching.

Configuration is in `.kiro/settings/mcp.json`. After `npm install`, the server appears in Kiro's MCP panel as **necrolink-wayback**.

### Usage in Development

The MCP server was used for:
- **Testing archive queries during development**: "Find the archived copy of http://www.geocities.com/SiliconValley/ closest to 1999-06-15"
- **Verifying zombie detection**: "Is http://www.altavista.com still the page it was in 2003?"
- **Exploring snapshots**: "When did https://www.google.com/reader/ stop being archived?"

Each call goes through the real Internet Archive API, so responses match what the web app would return. This helped validate the checker logic before building the UI.

The MCP server is documented in its own [README](../mcp-wayback/README.md) with examples and code references.

## 💻 Development Process

### What Was Built in Kiro

The following were developed using Kiro agents with spec guidance and hook verification:

1. **Core extractors** (PDF, Markdown, HTML) — following link-extraction spec
2. **Link checker and Wayback integration** — following link-checking spec
3. **Zombie detection logic** — following zombie-detection spec
4. **Document export and regeneration** — following document-export spec
5. **MCP server** — to enable Kiro to use Necrolink's tools

The steering docs kept these consistent in style, error handling, and security patterns.

### What Was Built Elsewhere

Some components were built in other editors:

- Initial Next.js project setup and configuration
- Frontend UI components and 3D graveyard visualization (Three.js, Framer Motion)
- Tailwind CSS theme customization
- Some bug fixes and UI polish

**Claude Code (Anthropic's coding agent) was also used, in the last days (Nov 29–30, 2026):**

- Review and test work: checking spec tasks against the code, adding missing tests (cache hit counts, the HTML style block, idempotent re-export, zip name collisions, per-IP limits), and fixing a broken component test
- Two fixes in `/api/zombie`: cited URLs removed from its logs, and the per-IP limiter's memory bound and tests
- Removing the AI stage (Kiro API) from zombie detection, so the app runs with no API key
- Documentation: QUICKSTART, ROADMAP, KIRO_DEMO_CHECKLIST, `.env.example` and the steering files brought in line with the code; Vercel deployment
- Committing work in progress from earlier sessions, in small reviewed commits

### What Worked Well

**Specs as guardrails**: Having requirements and design docs visible to agents prevented scope creep and kept features focused.

**Steering for consistency**: The technical-conventions doc meant every module used the same error handling (Result types), response shapes, and testing patterns without being told each time.

**Hooks for safety**: The verify-after-task hook caught several cases where changes to one module broke tests in another. This was especially valuable during the dependency upgrades (Next 16, React 19, Vitest 5).

**MCP for validation**: Being able to query the Wayback Machine directly in Kiro's chat made it easy to verify the checker was returning correct results.

### What Was Learned

**Spec structure matters**: Breaking features into requirements → design → tasks made it easy to pause and resume work. Each task had clear acceptance criteria.

**Property-based tests are powerful**: fast-check caught the timestamp comparison bug (treating "20231231" as a number made 1-second differences look like billions of seconds) and several URL normalization issues. These would have been hard to catch with example-based tests.

**Hooks need the right format**: The original test-on-save hook had invalid JSON and never ran. After fixing the format, it became genuinely useful.

**Steering prevents rework**: The working-with-existing-code rule (never rewrite, never weaken tests) was added after an earlier rewrite removed security settings. Following it after that prevented similar issues.

## 📊 By the Numbers

- **4 complete specs** in Kiro folder format (requirements, design, tasks)
- **4 steering documents** guiding all development
- **4 agent hooks** (2 file-based, 1 task-based, 1 agent-based)
- **Multiple task plans and code reviews** in `.agents/tasks/`
- **1 custom MCP server** with 3 tools
- **123 commits** since Oct 30, 2026 (Kiroween submission period)
- **576 tests** pass

## 🎓 Takeaway for Judges

This project demonstrates **spec-driven development with AI agents**. Every feature started as a spec that defined the problem, proposed a solution, and broke it into tasks. Steering docs kept decisions consistent across sessions. Hooks verified each change didn't break earlier work. The MCP server gave Kiro the same tools as the app, enabling validation during development.

The result: a working link rot detector with comprehensive tests, secure-by-design architecture, and documentation that matches the code — all built in a month for Kiroween 2026.
