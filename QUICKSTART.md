# 🚀 Necrolink Quick Start

Get up and running in 5 minutes.

## Prerequisites

- Node.js 18+ installed
- npm or yarn
- Git

## Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/necrolink.git
cd necrolink

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local

# Add your Kiro API key
# Edit .env.local and add:
# KIRO_API_KEY=your_key_here
# KIRO_API_BASE_URL=your_kiro_endpoint
```

## Run Locally

```bash
# Start development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000)

## Quick Test

1. Upload a Markdown file with some URLs
2. Wait for the graveyard view to appear
3. See links classified as ghosts 👻, lost souls 🪦, zombies 🧟, or living 🕯️
4. Click "Resurrect All" to fix broken links
5. Download your fixed document

## Development Workflow

### Run Tests
```bash
npm test
```

### Run Property-Based Tests
```bash
npm test -- property
```

### Lint Code
```bash
npm run lint
```

### Build for Production
```bash
npm run build
npm start
```

## Using the Wayback Machine MCP Server

The custom MCP server is in `.kiro/mcp-servers/wayback/`.

To use it in Kiro IDE:

1. Open Kiro settings
2. Add MCP server configuration
3. Point to `.kiro/mcp-servers/wayback/`
4. Restart Kiro
5. Use `wayback_search`, `wayback_get`, `wayback_closest` tools in chat

## Project Structure

```
necrolink/
├── .kiro/               # Kiro IDE configuration
│   ├── steering/        # Always-included context
│   ├── specs/           # Feature specifications
│   ├── hooks/           # Automated workflows
│   └── mcp-servers/     # Custom MCP servers
├── src/
│   ├── app/             # Next.js pages and API routes
│   ├── lib/             # Core logic
│   │   ├── extractors/  # Link extraction from documents
│   │   ├── checkers/    # Link health checking
│   │   ├── wayback/     # Internet Archive client
│   │   └── zombie/      # AI-powered content comparison
│   └── components/      # React components
├── tests/               # Test suites
└── public/              # Static assets
```

## Common Tasks

### Add a New Link Extractor

1. Read the spec: `.kiro/specs/link-extraction/` (requirements, design, tasks)
2. Create file: `src/lib/extractors/your-format.ts`
3. Write property-based tests: `tests/property/your-format.test.ts`
4. Add to extractor factory: `src/lib/extractors/index.ts`

### Test the Wayback API

```bash
# Query for snapshots
curl "http://web.archive.org/cdx/search/cdx?url=example.com&output=json&limit=5"

# Get archived page
curl "https://web.archive.org/web/20230615120000/https://example.com"
```

### Check Rate Limiting

The rate limiter is in `src/lib/wayback/rate-limiter.ts`:
- Max 5 requests/second to Wayback API
- Exponential backoff on 429/503 responses
- Logs all rate limit hits

## Debugging

### Enable Verbose Logging

Edit `.env.local`:
```
LOG_LEVEL=debug
```

### Test Zombie Detection

```bash
curl -X POST http://localhost:3000/api/zombie \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/page",
    "archivedContent": "original content here",
    "currentContent": "different content here"
  }'
```

### Inspect Wayback CDX Response

```bash
node scripts/test-wayback.js https://example.com
```

## Deployment

### Vercel (simplest)

1. On vercel.com, **Add New → Project** and import the GitHub repository.
2. Optional AI analysis: add `KIRO_API_KEY` and `KIRO_API_BASE_URL` under
   **Settings → Environment Variables**.
3. Deploy, open the URL and click **Try the demo document**.

`/api/check` streams for up to 300 seconds (`maxDuration`). Requests can land
on different server instances, so the in-memory caches are not always warm:
run the demo once before recording.

### AWS Lightsail (one long-running server)

Use this if you want the caches and Internet Archive pacing in one process.
(Amplify Hosting does not fit: it documents Next.js up to 15 and cuts SSR
responses at about 30 seconds.)

1. In the Lightsail console, create an instance: Linux, **OS Only → Ubuntu 24.04**,
   the 2 GB plan (`next build` needs the memory).
2. **Networking**: attach a static IP, and open ports 80 and 443 (HTTPS).
3. Connect with SSH and install Node 22, Caddy and the app:

   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt-get install -y nodejs git caddy
   git clone https://github.com/oscaroguledo/Necrolink.git && cd Necrolink
   npm ci && npm run build
   ```

4. Optional AI analysis: put `KIRO_API_KEY` and `KIRO_API_BASE_URL` in `.env.local`.
5. Run it as a service (`sudo nano /etc/systemd/system/necrolink.service`):

   ```ini
   [Unit]
   Description=Necrolink
   After=network-online.target

   [Service]
   User=ubuntu
   WorkingDirectory=/home/ubuntu/Necrolink
   Environment=NODE_ENV=production PORT=3000
   ExecStart=/usr/bin/npm start
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```

   ```bash
   sudo systemctl daemon-reload && sudo systemctl enable --now necrolink
   ```

6. HTTPS with Caddy. Without a domain, use sslip.io: for the static IP
   `3.91.20.7`, the name is `3-91-20-7.sslip.io`. In `/etc/caddy/Caddyfile`:

   ```
   3-91-20-7.sslip.io {
       reverse_proxy localhost:3000
   }
   ```

   ```bash
   sudo systemctl reload caddy
   ```

7. Open `https://3-91-20-7.sslip.io`, click **Try the demo document**, and check
   the cards appear one by one (streaming works).

Logs: `journalctl -u necrolink -f` (one JSON line per event). To update:
`git pull && npm ci && npm run build && sudo systemctl restart necrolink`.


## Troubleshooting

### "Module not found" errors
```bash
rm -rf node_modules package-lock.json
npm install
```

### PDF extraction fails
PDFs are parsed with `pdfjs-dist`; reinstall dependencies with `npm ci`.
Encrypted and corrupt PDFs are rejected with a clear error.

### Wayback API timeouts
Check rate limiting settings in `.env.local`:
```
WAYBACK_RATE_LIMIT=5
```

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
