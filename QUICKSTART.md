# 🚀 Necrolink Quick Start

Get up and running in 5 minutes.

## Prerequisites

- Node.js 22.13 or newer (`engines` in package.json)
- npm
- Git

## Setup

```bash
git clone https://github.com/oscaroguledo/Necrolink.git
cd Necrolink
npm install
```

The app works without any settings. The Kiro API is optional: without it,
zombie detection uses its heuristics only (parked pages, redirects to another
domain, title and text similarity). To turn on AI analysis, create `.env.local`:

```
KIRO_API_KEY=<the key from your Kiro console>
KIRO_API_BASE_URL=<the API endpoint shown in the Kiro console>
# KIRO_MODEL=kiro/auto   (the default)
```

## Run Locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

## Quick Test

1. Click **Try the demo document**, or drop a Markdown, HTML or PDF file.
2. Watch the cards appear one by one as each link is checked.
3. Links are sorted into living 🕯️, ghosts 👻, zombies 🧟 and lost souls 🪦.
4. Untick any link you don't want changed, then **Preview** or **Download** the fixed document.
5. Check more documents with **Keep this, check another**; with two or more,
   **Download all N (.zip)** zips them with a summary.

## Development Workflow

```bash
npm test                 # Vitest in watch mode
npx vitest run           # one run of the whole suite
npm run test:property    # property-based tests only
npm run lint             # ESLint, no warnings allowed
npm run build && npm start
```

## Using the Wayback Machine MCP Server

The server is in `mcp-wayback/` and is registered for Kiro in
`.kiro/settings/mcp.json` as `necrolink-wayback`, so Kiro starts it when you
open the project. To run it by hand: `npm run mcp:wayback`.

Tools:

- `find_snapshot`: the archived copy closest to a date (or the newest)
- `list_snapshots`: distinct captures of a URL over time
- `check_link`: Necrolink's full check (living, ghost, lost soul or zombie, with the reason)

## Project Structure

```
Necrolink/
├── .kiro/
│   ├── steering/        # Always-included context
│   ├── specs/           # Feature specs (requirements, design, tasks)
│   ├── hooks/           # Automated workflows
│   └── settings/        # mcp.json
├── mcp-wayback/         # Wayback Machine MCP server
├── src/
│   ├── app/             # Pages and API routes (check, export, extract, zombie)
│   ├── components/      # React components
│   ├── lib/
│   │   ├── extractors/  # Markdown, HTML and PDF link extraction
│   │   ├── checker/     # Link checks and the /api/check stream
│   │   ├── wayback/     # Internet Archive client, cache, rate limiter
│   │   ├── zombie/      # Content comparison and AI analysis
│   │   └── exporters/   # Fixed Markdown and HTML, PDF report
│   └── types/
└── tests/               # unit, integration, property, components
```

## Common Tasks

### Add a New Link Extractor

1. Read the spec: `.kiro/specs/link-extraction/` (requirements, design, tasks)
2. Create the extractor: `src/lib/extractors/<format>.ts`
3. Write property-based tests in `tests/property/`
4. Register it in `src/lib/extractors/index.ts`

### Test the Wayback API

```bash
# Query for snapshots
curl "https://web.archive.org/cdx/search/cdx?url=example.com&output=json&limit=5"

# Get archived page
curl "https://web.archive.org/web/20230615120000/https://example.com"
```

### Internet Archive Pacing

All requests to web.archive.org share one limiter (`src/lib/wayback/cdx.ts`):
12 requests a minute with a burst of 5 (set `WAYBACK_MAX_PER_MINUTE` and
`WAYBACK_BURST` to change them). After the Archive refuses a connection or
answers 429, Necrolink stops contacting it for 5 minutes.

## Debugging

### Logs

The server writes one JSON line per event (for example `check.finished`,
`cache.stats`, `wayback.query`). Logs never contain filenames, document text
or cited URLs. Tests are silent unless `LOG_IN_TESTS=1` is set.

### Test Zombie Detection

```bash
curl -X POST http://localhost:3000/api/zombie \
  -H "Content-Type: application/json" \
  -d '{
    "linkId": "link_1",
    "url": "https://example.com/page",
    "finalUrl": "https://example.com/page",
    "suspicionReason": "Redirected to another domain"
  }'
```

Each IP may call `/api/zombie` 20 times a minute; after that it gets 429.

## Deployment

Deploy to **Vercel**. The hackathon has no AWS requirement, and Amplify
Hosting documents Next.js only up to version 15 (this app uses Next.js 16),
so Amplify isn't used.

1. On vercel.com, **Add New → Project** and import the GitHub repository.
2. Optional AI analysis: add `KIRO_API_KEY` and `KIRO_API_BASE_URL` under
   **Settings → Environment Variables**.
3. Deploy, open the URL and click **Try the demo document**.

`/api/check` streams for up to 300 seconds (`maxDuration`). Requests can land
on different server instances, so the in-memory caches are not always warm:
run the demo once before recording.

Keep the app free and running until judging ends: **Jan 29, 2027, 1:00 PM
Pacific**. It must keep working without the Kiro API (Kiro credits expire on
Dec 31), which it does: zombie detection falls back to its heuristics.

## Troubleshooting

### "Module not found" errors
```bash
rm -rf node_modules
npm ci
```

### PDF extraction fails
PDFs are parsed with `pdfjs-dist`; reinstall dependencies with `npm ci`.
Encrypted and corrupt PDFs are rejected with a clear error.

### Wayback lookups are slow or blocked
The Internet Archive blocks clients that go too fast, so lookups are paced
(see [Internet Archive Pacing](#internet-archive-pacing)). If it has blocked you,
wait 5 minutes; lower `WAYBACK_MAX_PER_MINUTE` if it keeps happening.

### Tests hanging
`npm test` starts Vitest in watch mode; use `npx vitest run` for a single run.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

## License

MIT - see [LICENSE](LICENSE) file.

## Questions?

- Check the specs in `.kiro/specs/`
- Read the steering docs in `.kiro/steering/`
- Open an issue on GitHub

---

**Happy link resurrection! 👻🪦✨**
