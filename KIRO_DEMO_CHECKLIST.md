# 👻 Kiro Demo Checklist for Necrolink

This document tracks **how** Kiro IDE features were used, for the hackathon write-up and judging criteria.

The quoted paragraphs are drafts for the write-up. Keep only what matches what you actually did in Kiro: judges compare the write-up with the repository.

## 🎯 Kiro Features to Demonstrate

### 1. Steering Files ✅ (Always-Included Context)

**Purpose**: Provide persistent context about product vision, technical standards, and API usage.

**What we created**:
- `.kiro/steering/product-vision.md` - The spooky theme and UX principles
- `.kiro/steering/technical-conventions.md` - Code standards, architecture, testing strategy
- `.kiro/steering/api-guidelines.md` - Rate limits, caching, error handling for external APIs
- `.kiro/steering/working-with-existing-code.md` - Extend, never rewrite; never weaken a test; the security settings that must not be removed

**How it helps**:
- Kiro always knows the spooky theme when writing UI components
- Every API integration follows the Internet Archive's rate limits
- TypeScript strict mode is used consistently
- Property-based testing is always considered for parsers
- Rewrites can no longer silently drop security settings or replace tests with weaker ones

**For the write-up**:
> "Steering files act as persistent project memory. technical-conventions.md asks for property-based tests on every parser, so they were planned from the first spec. After an early rewrite quietly removed security settings and weakened tests, I added working-with-existing-code.md, which lists what must never be removed and makes Kiro run the full check before calling a task done."

### 2. Specs ✅ (Feature Documentation)

**Purpose**: Structured feature specifications with clear success criteria.

**What we created** (each folder holds `requirements.md`, `design.md` and `tasks.md`):
- `.kiro/specs/link-extraction/` - Parsing PDFs, Markdown, HTML
- `.kiro/specs/link-checking/` - Ghost/lost soul/zombie/living classification
- `.kiro/specs/zombie-detection/` - AI-powered content comparison
- `.kiro/specs/document-export/` - Reconstructing fixed documents

**How it helps**:
- Clear acceptance criteria before coding
- Edge cases documented upfront
- API contracts defined early
- Testing strategy specified

**For the write-up**:
> "Each spec listed the properties to test before any code existed. Those property tests then found bugs in the specs' own code sketches: the spec 02 sketch picked the closest archived copy by subtracting timestamps as integers, and the spec 01 sketch let 'April 31' roll over to May 1."

### 3. Hooks ✅ (Automated Workflows)

**Purpose**: Run commands or prompts automatically on file events.

**What we created** (`.kiro/hooks/`):
- `test-on-save.json` - When a `.ts` or `.tsx` file under `src/` changes, runs the tests affected by uncommitted changes
- `lint-on-save.json` - When a `.ts` or `.tsx` file under `src/` changes, runs ESLint on `src` and fails on any warning
- `verify-after-task.json` - After each spec task, type-checks, lints and runs the whole suite
- `update-readme-on-spec-change.json` - Agent prompt to sync the README when specs change

**How it helps**:
- Immediate feedback loop when coding
- A spec task can never quietly break earlier work
- Documentation stays in sync automatically

**For the write-up**:
> "The test-on-save and lint-on-save hooks gave instant feedback during development. The verify-after-task hook runs the full suite after every spec task, so a task can't pass by breaking something it didn't touch. The README-sync hook kept the documentation in step with the specs."

### 4. Custom MCP Server ✅ (The Star Feature)

**Purpose**: A Wayback Machine MCP server, so Kiro can query the Internet Archive while I write code.

**What we built**:
```
mcp-wayback/
├── server.ts          # stdio MCP server (npm run mcp:wayback)
├── tools.ts           # the three tools, on the same code as the app
├── stdio-logging.ts   # logs to stderr so stdout stays clean for MCP
└── README.md
.kiro/settings/mcp.json  # registers it with Kiro as "necrolink-wayback"
```

**Tools it exposes**:
- `find_snapshot` - The archived copy closest to a date (or the newest)
- `list_snapshots` - Distinct captures of a URL over time
- `check_link` - Necrolink's full check: living, ghost, lost soul or zombie, with the reason

It reuses the app's code, so the same protections apply: no private addresses are fetched, Internet Archive requests are paced, and it backs off for 5 minutes if the Archive pushes back.

**Still to do**: take a screenshot of Kiro's chat calling one of the tools.

**For the write-up**:
> "The custom Wayback Machine MCP server gives Kiro the same archive tools as the app. I could ask Kiro, in the editor, when a page stopped being archived as a working copy, and check the answer against what Necrolink reported. The server is a standalone deliverable: other developers can add it to their own Kiro setup."

### 5. Property-Based Testing ✅ (Innovation Points)

**Purpose**: Catch edge cases in parsers that manual tests would miss.

**What we test** (`tests/property/`):
- URL normalization is idempotent: `normalize(normalize(x)) === normalize(x)`, and keeps the domain and path
- Date extraction never crashes and rejects impossible dates
- The chosen archived copy is always the closest in real time; the rate limiter never exceeds its limit
- Export changes only the links it should, leaves the rest byte-for-byte identical, and exporting an export again changes nothing

**For the write-up**:
> "Property-based testing caught 10 bugs (all in [BUGS_FOUND.md](BUGS_FOUND.md)), including:
> 1. Picking the closest archived copy by subtracting `YYYYMMDDhhmmss` timestamps as integers made a 1-second gap look 8.87 billion apart, so the wrong version of a page was resurrected.
> 2. 'April 31' in a citation silently became May 1, so a link would be resurrected from the wrong day.
> 3. The rate limiter let concurrent callers through together, bursting past the Internet Archive's limit.
> 4. URL normalization was not idempotent: removing every tracking parameter left a trailing `?`, and options were not deep-merged with the defaults.
> Each was found by generating thousands of random inputs and checking an invariant, and fast-check shrank each failure to a minimal example."

### 6. Kiro CLI or Web (Bonus Points)

**Status**: Not used yet. Everything so far was done in the Kiro IDE.

If you try it before December 4, pick one small real task (for example, regenerating the PDF test fixtures in `tests/fixtures/` or asking it to review `mcp-wayback/`), then write one or two sentences on what you did and how it compared with the IDE. If you don't use it, leave it out of the write-up; it's a bonus, not a requirement.

## 📝 Write-Up Structure

### Section 1: The Problem
Link rot is real. Pew Research ("When Online Content Disappears", May 2024): 38% of web pages that existed in 2013 were no longer accessible a decade later. Check the figure against the report before publishing.

### Section 2: The Solution
Necrolink resurrects dead links from the Internet Archive, flags zombies (links that still load but no longer show what was cited), and says plainly when a link can't be saved.

### Section 3: How Kiro Accelerated Development

#### 3.1 Steering Files as Persistent Memory
- Product vision kept UI consistent
- Technical conventions enforced best practices
- API guidelines prevented rate-limit issues
- Working-with-existing-code stopped rewrites from dropping security settings or weakening tests

#### 3.2 Specs Drove Quality
- Clear success criteria
- Property tests specified upfront
- Edge cases documented

#### 3.3 Hooks Automated the Tedious
- Test-on-save provided instant feedback
- Lint-on-save caught lint warnings as soon as a file changed
- Verify-after-task kept every spec task from breaking earlier work
- README stayed in sync automatically

#### 3.4 Custom MCP Server (The Highlight)
- Built the Wayback Machine server (`find_snapshot`, `list_snapshots`, `check_link`)
- Queried the archive directly in the IDE
- Server is a standalone deliverable
- [Screenshot of using MCP server in Kiro]

#### 3.5 Property-Based Testing Caught Real Bugs
- The 10 bugs in BUGS_FOUND.md, with the counterexamples fast-check found
- Show the test code that caught them
- Explain why manual tests would have missed them

### Section 4: Hosting
The rules ask for a URL to the working app, not a particular host, and there is no AWS requirement. It runs on Vercel (Amplify documents Next.js only up to 15; see [QUICKSTART.md](QUICKSTART.md#deployment)). Add the live URL once deployed:
- Results stream to the page as each link is checked
- It stays up until Jan 29, 2027, 1:00 PM Pacific, and works without the Kiro API (zombie detection falls back to heuristics)
- The Kiro API key is kept in the host's settings, not in the repository
- Logs are one JSON line per event, without filenames or cited URLs

### Section 5: Innovation
- Public API (Internet Archive)
- Novel zombie detection
- Property-based testing on parsers, the archive client and export
- Custom MCP server

### Section 6: Demo
- Link to video (< 3 minutes)
- Link to live deployment
- Link to repository: https://github.com/oscaroguledo/Necrolink

## 🎬 Video Script (< 3 minutes)

The full script, with timings and what to say, is in [docs/DEMO.md](docs/DEMO.md). It uses the built-in demo document, whose results are known in advance.

## 📊 Impact Metrics for Demo

The demo document (**Try the demo document** button) has 7 real links, each run through the real checker in November 2026:

| Link | Result |
|---|---|
| GeoCities SiliconValley | 🧟 Zombie: now redirects to Yahoo; archived 1999 copy |
| AltaVista | 🧟 Zombie: now redirects to Yahoo Search; archived 2001 copy |
| White House technology agenda | 👻 Ghost: 404 now; resurrected from 2014-12-30, the date it was cited |
| Google Reader | 🪦 Lost soul: 404, and only login redirects were archived |
| Project dataset | 🪦 Lost soul: the domain never existed |
| Wikipedia, Example Domain | 🕯️ Living |

**Optional, for extra impact**: also run a real open-access paper from arXiv (2015–2018) and quote its real counts. Run it before recording, and use only the numbers Necrolink actually shows.

**Demo steps**:
1. Click **Try the demo document**
2. Show the graveyard filling in as results stream
3. Point out the White House ghost, the GeoCities zombie and the Google Reader lost soul
4. Untick one link, then **Preview** the fixed document
5. **Download fixed document** and show the before and after
6. Switch to Kiro and show the MCP server answering an archive question

## ✅ Final Checklist

### Before Submitting
- [x] All commits made during the hackathon (first commit 2026-11-12)
- [x] MIT License visible on GitHub
- [x] `.kiro/` folder committed (not in `.gitignore`)
- [x] README is comprehensive
- [ ] Video is < 3 minutes, uploaded to YouTube as **public**
- [ ] Write-up mentions Kiro features used
- [ ] Category chosen (Resurrection or Costume Contest)
- [ ] Blog post published on a third-party platform, saying it was written for the Kiroween 2026 hackathon
- [ ] Social post that starts with #KiroweenHackathon26, written in your own words (judged on original thoughts vs AI writing), URL added to the submission
- [ ] Working app URL in the submission, free and open to judges until the Judging Period ends (Jan 29, 2027, 1:00 PM Pacific). It must work without the Kiro API: redeemed Kiro credits expire Dec 31, 2026
- [ ] Kiro credits requested by Dec 1, 2026, 12:00 PM Pacific (if wanted) and redeemed by Dec 4
- [ ] Any pre-existing code, and any work done with tools other than Kiro, disclosed in the submission
- [ ] Video checked for third-party trademarks (the demo shows GeoCities, Yahoo, AltaVista, Google Reader); ask the Hackathon Manager in writing before the deadline if unsure

### Write-Up Must Include
The rules list these questions; answer the ones that apply:
- [ ] Kiro IDE, CLI, Web, Crew: which you used and how they differed
- [ ] Custom agents, and Kiro powers, if you used any
- [ ] Hooks: what each automated and how it helped
- [ ] Specs: how they were structured, and how spec-driven compared with vibe coding
- [ ] Steering: which strategy made the biggest difference
- [ ] MCP: what the Wayback server made possible
- [ ] Property-based testing: what it caught that unit tests missed
- [ ] Custom MCP server description + code link
- [ ] Property-based testing bugs found (with examples)
- [ ] Screenshot of MCP server in action
- [ ] Comparison: Kiro IDE vs traditional development

### Video Must Show
- [ ] Real document with broken links
- [ ] The graveyard results interface
- [ ] At least one zombie detection
- [ ] The resurrection process
- [ ] Before/after comparison
- [ ] (Bonus) The Kiro MCP server in the IDE

---

**Next Steps** (deadline: December 4, 2026, 2:00 PM Pacific):
1. Deploy (Vercel is enough) and add the live URL to the README
2. Take the MCP server screenshot in Kiro
3. Record the video from [docs/DEMO.md](docs/DEMO.md) and upload it to YouTube as public
4. Write the write-up, blog post and social post from the drafts above
5. Submit

Good luck! 🚀👻
