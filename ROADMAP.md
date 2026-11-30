# 🗓️ Necrolink Development Roadmap

**Hackathon Deadline**: December 4, 2026, 2:00 PM Pacific (5:00 PM Eastern)

## Week 1: Nov 12–18 (Foundation) ✅

### Day 1-2: Project Setup ✅
- [x] Initialize repository with MIT license
- [x] Set up Next.js + TypeScript (tests moved from Jest to Vitest)
- [x] Create steering documents (product, technical, API, working with existing code)
- [x] Write first spec (link extraction)
- [x] Configure Kiro hooks (test-on-save, lint-on-save, README sync, verify after each spec task)
- [x] Create comprehensive README

### Day 3-4: Link Extraction ✅
- [x] Install dependencies (pdfjs-dist instead of pdf-parse, unified/remark, cheerio, fast-check)
- [x] Implement URL normalization with property-based tests
- [x] Implement Markdown link extractor
- [x] Implement HTML link extractor
- [x] PDF link extractor (annotations and text, with citation dates)
- [x] Create `/api/extract` endpoint
- [x] Test with real documents (`tests/fixtures/`, including a 50-page PDF)

### Day 5-7: Document First MVP ✅
- [x] Get ONE real PDF working end-to-end
- [x] Show extracted links in simple UI
- [x] Verify property tests catch actual bugs
- [x] Document bugs found for write-up ([BUGS_FOUND.md](BUGS_FOUND.md))
- [x] Update README with progress

**Deliverable**: Can extract links from a real academic paper ✅

## Week 2: Nov 19–25 (Core Features) ✅

### Day 8-10: Wayback Machine Integration ✅
- [x] Write spec for link checking
- [x] Implement CDX API client with rate limiting (token bucket plus circuit breaker)
- [x] Build response caching layer (in memory, TTL and size cap)
- [x] Create link status classifier (ghost/lost soul/zombie/living)
- [x] Create `/api/check` endpoint (streams results as Server-Sent Events)
- [x] Test with rate limiting and error handling

### Day 11-12: Custom MCP Server ✅
- [x] Design Wayback Machine MCP server protocol (`find_snapshot`, `list_snapshots`, `check_link`)
- [x] Implement MCP server for Wayback API ([`mcp-wayback/`](mcp-wayback/README.md))
- [ ] Test MCP server within Kiro and take a screenshot
- [x] Document MCP server setup
- [x] Register it in `.kiro/settings/mcp.json`

**Key for write-up**: This is the standout Kiro feature

### Day 13-14: Zombie Detection ✅
- [x] Write spec for zombie detection
- [x] Implement page content fetcher (SSRF-safe, Readability)
- [x] Build AI comparison prompt
- [x] Integrate the Kiro API (optional; heuristics work without it)
- [x] Test with known zombie cases (`tests/fixtures/zombie/`)
- [x] Create `/api/zombie` endpoint (20 requests a minute per IP)

**Deliverable**: Can detect when a link's content has changed ✅

## Week 3: Nov 26–Dec 1 (Polish & Deploy) 🚧

### Day 15-16: Graveyard Interface ✅
- [x] Design graveyard results view (haunted graveyard theme, 3D scene)
- [x] Build upload interface (file, demo document, pasted Markdown)
- [x] Build results dashboard with ghost/lost soul/zombie/living sections
- [x] Add resurrection action (per-link fix toggle, then export)
- [x] Show before/after preview

### Day 17-18: Document Export ✅
- [x] Write spec for document reconstruction
- [x] Implement fixed document generator (Markdown, HTML, report for PDFs)
- [x] Add download functionality, including "Download all (.zip)"
- [x] Test that structure is preserved
- [x] Property test: reconstruction preserves non-URL content
- [x] Property test: exporting an export again changes nothing

### Day 19-20: Deployment
- [ ] Deploy a working app URL on Vercel (see [QUICKSTART.md](QUICKSTART.md#deployment); no AWS requirement, and Amplify documents Next.js only up to 15)
- [ ] Optional: add `KIRO_API_KEY` and `KIRO_API_BASE_URL` in Vercel's environment variables
- [ ] Test deployed version
- [ ] Set up monitoring/logging (journald; optional CloudWatch agent. The app logs one JSON line per event)

### Day 21: Start Dev Log
- [ ] Begin blog post draft
- [x] Document interesting bugs found by property tests
- [ ] Screenshot the MCP server in action
- [x] List all Kiro features used ([KIRO_DEMO_CHECKLIST.md](KIRO_DEMO_CHECKLIST.md))

**Deliverable**: Working app at a public URL (the rules ask for one)

## Week 4: Dec 2–4 (Submission)

### Day 22-23: Video Demo
- [x] Write script (under 3 minutes, [docs/DEMO.md](docs/DEMO.md))
- [ ] Record screen capture
- [ ] Show real broken document → fixed version
- [ ] Highlight zombie detection
- [ ] Demonstrate MCP server
- [ ] Edit and add captions (no copyrighted music!)

### Day 24: Write-up & Submit
- [ ] Final README polish (add the live URL and video link)
- [ ] Complete blog post
- [ ] Write hackathon write-up document
- [ ] Record Kiro features used
- [ ] Link to YouTube video
- [ ] Verify all requirements met
- [ ] Submit by 2 PM Pacific on December 4, 2026 ⏰

## Requirements Checklist

### Repository ✅
- [x] Public repository
- [x] MIT License visible in GitHub
- [x] `.kiro/` directory committed
- [x] All commits made during the hackathon (first commit 2026-11-12)
- [x] Comprehensive README
- [x] Clear setup instructions ([QUICKSTART.md](QUICKSTART.md))

### Kiro Usage ✅
- [x] Steering files (4)
- [x] Specs (4, each with requirements, design and tasks)
- [x] Hooks (4)
- [x] Custom MCP server (Wayback Machine)
- [x] Property-based testing
- [ ] Kiro CLI or Web usage documented

### Working App
- [ ] Public URL to the working app (no AWS requirement in the rules)
- [ ] Keep it free and running until judging ends (Jan 29, 2027, 1:00 PM Pacific), working without the Kiro API after credits expire on Dec 31

### Innovation Points ✅
- [x] Uses public APIs (Internet Archive)
- [x] Zombie detection (novel feature)
- [x] Property-based testing on parsers, the archive client and export
- [x] Spooky theme makes results scannable

### Deliverables
- [ ] Video (< 3 minutes, **public** on YouTube)
- [ ] Write-up document
- [ ] Category chosen (Resurrection or Costume Contest)
- [ ] Write-up on how Kiro was used
- [ ] Blog post, saying it was written for the Kiroween 2026 hackathon (Bonus Blog Prize)
- [ ] Social post starting with #KiroweenHackathon26 (Social Blitz Prize)

## Stretch Goals (If Time Permits)

### Browser Extension
- [ ] Manifest V3 setup
- [ ] Check links on current page
- [ ] Quick resurrection button

### GitHub Action
- [ ] YAML workflow
- [ ] Check repo docs for broken links
- [ ] Post comment with results

### BibTeX Support
- [ ] Parse .bib files
- [ ] Extract DOIs and URLs
- [ ] Generate fixed .bib file

### Batch Processing
- [x] Process multiple documents ("Download all (.zip)" with a summary report)
- [ ] Queue system
- [ ] Email results when done

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| PDF parsing too hard | Done with pdfjs-dist; Markdown/HTML were built first |
| Wayback API rate limits | Token bucket, circuit breaker and 24h cache, all in place |
| Kiro API costs | Heuristics first; AI only for uncertain cases, capped per request and per IP |
| Time crunch | Features are done: the remaining days go to deploy, video and write-up |
| Deployment issues | Vercel only needs the repository; the app runs without the Kiro API |

## Daily Standup Questions

1. What did I ship yesterday?
2. What will I ship today?
3. What's blocking me?
4. Am I on track for the deadline?

## Success Metrics for Demo

- ✅ Show extraction from real academic paper
- ✅ Find dead links (the demo document has 1 ghost and 2 lost souls)
- ✅ Catch at least 1 zombie (GeoCities and AltaVista in the demo)
- 🚧 Demonstrate MCP server (needs the Kiro screenshot)
- ✅ Show before/after document
- ✅ Mention bugs found by property tests

---

**Last Updated**: 2026-11-29  
**Status**: Features complete; deployment and submission deliverables remain 🚧
