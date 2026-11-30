# Zombie Detection (AI-Powered Content Comparison): Implementation Tasks

**Status**: Implemented; open items noted below  
**Created**: 2026-11-12  
**Owner**: Core Team

---

## Tasks

### Phase 1: Content Extraction
- [x] **Task 1.1**: Set up Readability + jsdom
  - Install dependencies
  - Test basic extraction
  - Handle extraction failures

- [x] **Task 1.2**: Implement `extractMainContent()`
  - Parse HTML with jsdom
  - Run Readability algorithm
  - Fallback to body text if needed
  - Return title and content

- [x] **Task 1.3**: Implement Wayback toolbar removal
  - _Done differently: archived pages are fetched with the `id_` raw URL, so the toolbar is never in the HTML (`rawArchiveUrl()` in detector.ts)._
  - Strip Wayback injected scripts
  - Remove toolbar HTML
  - Test with real Wayback URLs

- [x] **Task 1.4**: Unit tests for extraction
  - Test with article page
  - Test with page that has ads/nav
  - Test with complex nested HTML
  - Test extraction failure fallback

### Phase 2: Quick Similarity Check
- [x] **Task 2.1**: Implement string similarity function
  - _Jaccard on titles, cosine on word frequencies for page text (similarity.ts)._
  - Jaccard index on word sets
  - Or: Levenshtein distance
  - Or: Simple word overlap
  - Choose simplest that works

- [x] **Task 2.2**: Implement `quickSimilarityCheck()`
  - _Stage 1 heuristics in detector.ts: parked page, redirect domain, title and text similarity._
  - Compare domains
  - Compare titles
  - Return confidence score
  - Short-circuit on obvious cases

- [x] **Task 2.3**: Property-based tests
  - _In tests/unit/zombie-content.test.ts and tests/unit/similarity.test.ts._
  - Identical strings have similarity 1.0
  - Completely different strings have similarity ~0
  - Symmetry: sim(a,b) === sim(b,a)

### Phase 3: AI Integration
- [x] **Task 3.1**: Set up Kiro API client
  - _Tested with a mocked fetch; a live call needs `KIRO_API_KEY` and `KIRO_API_BASE_URL`._
  - Small fetch wrapper (no SDK needed)
  - Configure KIRO_API_KEY and KIRO_API_BASE_URL
  - Test basic completion

- [x] **Task 3.2**: Implement zombie detection prompt
  - Craft clear prompt with examples
  - Truncate content to 2000 chars
  - Request structured JSON response
  - Handle parsing errors

- [x] **Task 3.3**: Implement `analyzeWithAI()`
  - _Retries once on 429 or 5xx._
  - Call the Kiro API
  - Parse JSON response
  - Handle API errors
  - Retry on rate limit (with backoff)

- [ ] **Task 3.4**: Cost optimization — _Partial: token usage is logged per call (`zombie.ai`) and AI calls are capped (50 per /api/check request, 1 per /api/zombie request). No monthly estimate or budget alert yet._
  - [x] Track API calls per session
  - [x] Log token usage
  - [ ] Estimate monthly cost
  - [ ] Set budget alerts

### Phase 4: End-to-End Zombie Detection
- [x] **Task 4.1**: Implement `detectZombie()`
  - Fetch archived page
  - Fetch current page
  - Extract content from both
  - Run quick check
  - Run AI analysis if needed
  - Return zombie report

- [ ] **Task 4.2**: Add caching — _Partial: reports are cached 24h, keyed by URL, final URL and snapshot (not a content hash). No user invalidation yet._
  - [x] Cache zombie results for 24h
  - [ ] Key by URL + content hash
  - [ ] Invalidate on user request

- [x] **Task 4.3**: Error handling
  - Handle Wayback fetch failures
  - Handle current page fetch failures
  - Handle AI API errors
  - Return error status with details

### Phase 5: API Endpoint
- [x] **Task 5.1**: Create `/api/zombie` route
  - Accept suspicious link
  - Run zombie detection
  - Return analysis result

- [x] **Task 5.2**: Integrate with check endpoint
  - Call zombie detection for suspicious links
  - Update link status based on result
  - Stream zombie results back

- [ ] **Task 5.3**: Rate limiting — _Partial: /api/zombie allows 20 requests a minute per IP and returns 429 with Retry-After. /api/check caps AI calls per request, not per IP; no queue._
  - [ ] Limit AI calls per IP
  - [ ] Queue requests if needed
  - [x] Return 429 if over limit

### Phase 6: Testing
- [x] **Task 6.1**: Create test fixtures
  - Known zombie: domain takeover
  - Known zombie: topic change
  - Known living: minor update
  - Known living: redesign

- [x] **Task 6.2**: Integration tests
  - _Run on the fixtures with a fake network, not against live sites._
  - Test with real zombie case
  - Test with real living case
  - Test with archived vs. current
  - Verify confidence scores

- [ ] **Task 6.3**: Test AI prompt quality — _Partial: the prompt and reply parsing are tested with mocked replies (tests/unit/zombie-ai.test.ts). No live run on a labelled set yet; it needs a Kiro API key._
  - [ ] Does it catch obvious zombies?
  - [ ] Does it avoid false positives?
  - [ ] Are explanations clear?
  - [ ] Iterate on prompt if needed

### Phase 7: UI Integration
- [x] **Task 7.1**: Display zombie report
  - _The card shows the reason, the then/now titles, confidence and links to the cited and current pages. Changed titles are shown instead of highlighted sections._
  - Show reason in graveyard
  - Highlight changed sections
  - Link to both versions

- [ ] **Task 7.2**: Allow user override — _Partial: unticking a zombie in the graveyard keeps it unchanged in the export, but there are no "mark as living/zombie" buttons and the cached result is not updated._
  - [ ] "Mark as living" button
  - [ ] "Mark as zombie" button
  - [ ] Update cached result

---

## Testing Notes

**Known Zombie Cases** (for testing):
1. Domain takeover: old blog → parking page
2. Topic change: research site → commercial site
3. Complete replacement: original content gone

**Known Living Cases**:
1. Minor update: typo fixes, small edits
2. Redesign: same content, new template
3. Expansion: added sections, original content intact

**Test Prompt Quality**:
- Run 100 known cases through AI
- Measure accuracy, false positives, false negatives
- Iterate on prompt wording
- A/B test different prompt formats

---
