# Zombie Detection (Content Comparison): Requirements

**Status**: Implemented  
**Created**: 2026-11-12  
**Owner**: Core Team  
**Changed**: 2026-11-29: the AI stage (Kiro API) was removed; text comparison decides every case.

---

## Requirements

### Must Have
- Compare archived snapshot with current live page
- Use text comparison to determine if content has changed significantly
- Extract main text content from both versions (strip ads, nav, footer)
- Detect domain takeovers (now spam/casino/parking page)
- Detect complete topic changes (research paper → unrelated content)
- Return confidence score (0-1) for zombie classification
- Provide human-readable explanation of what changed
- Only check suspicious links (not every link), to keep page downloads down
- Cache zombie detection results for 24 hours

### Should Have
- Strong signals first (parked page, new spam), then a quick similarity check;
  uncertain cases get a cautious verdict with lower confidence
- Compare title tags first (cheap check)
- Detect redirect chains and domain changes
- Handle paywalled content gracefully

### Could Have (Stretch Goals)
- Visual diff showing what changed
- Screenshot comparison for visual changes
- Detect soft paywalls vs. content changes
- Multi-language support for non-English pages

### Won't Have (Out of Scope)
- Real-time monitoring of changes
- Historical trend analysis
- Browser automation for JavaScript-heavy sites
- Login to check authenticated content

---

## Success Criteria

### Functional
1. ✅ Correctly identifies zombies (domain takeover, topic change)
2. ✅ Avoids false positives (minor updates aren't zombies)
3. ✅ Explanations say what changed
5. ✅ Handles errors gracefully

### Quality
1. ✅ Integration tests with known zombie/living cases
2. ✅ False positive rate <10%
3. ✅ Clear error messages

### Performance
1. ✅ Quick check takes <500ms
2. ✅ No paid API: checking costs nothing

### User Experience
1. ✅ Zombie explanation is human-readable
2. ✅ Shows what changed
3. ✅ Links to both versions for verification
4. ✅ Allows manual override

---

## Edge Cases

1. **Paywall pages**: Can't fetch content → mark as "uncertain"
2. **JavaScript-heavy SPAs**: Readability may fail → use raw text
3. **Non-English content**: word-based comparison still works, but may be less accurate
4. **Very short pages**: Hard to determine drift → lower confidence
5. **Redirects**: Compare final destination, not intermediate
6. **Soft 404s**: Page returns 200 but says "not found" → check content
7. **Archived page won't load**: Can't compare → return error

---
