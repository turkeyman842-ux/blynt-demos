# Blynt Demos

Three industry-specific demo websites built from the Blynt website starter. **Sample content only:** fictional businesses, sample prices, example.com addresses, 555 phone numbers, no reviews, awards, licences or results. Every page carries a demo banner and the footer says it is not a real business.

| Demo | Shows | Key pages |
|------|-------|-----------|
| `trades` (Demo Electrical Services) | Click-to-call, quote request form with job type, service areas list and structured data | Home, Services, Service areas, Get a quote |
| `salon` (Demo Hair Studio) | Services with sample price table, booking link-out to the salon's own booking page, phone and email fallback | Home, Services and prices, Book, Contact |
| `accountants` (Demo Accounting Practice) | First-meeting checklist, consultation request, no unverified credential claims | Home, Services, What to bring, About, Contact |

## Reproduce (needs Node 22 or newer and the website starter checked out next to this repo)
```
node scripts/make-demo.mjs all                 # copies the starter into out/<demo> and applies the overlay
node scripts/verify-demo.mjs all --browser     # starter tests, build, strict check, browser audit, smoke test
node --test "tests/*.test.mjs"                 # this repo's own tests
```
Set `BLYNT_STARTER_DIR` if the starter is elsewhere. `overlays/<demo>/` holds each demo's config, colour theme and pages; `overlays/_common/` holds what all three share. Output is byte-identical on every build (tested).

## Verified (2026-12-08, starter 0.2.3, Linux, Node 22, Chromium)
Each demo: starter unit tests pass, build passes, strict check passes with zero warnings, smoke test 12/12, browser audit passes (trades 183, salon 184, accountants 208 checks). This repo: 9 tests pass. The audit found and I fixed one real issue: skipped heading levels on two services pages.

## Not verified / limits (see KNOWN-ISSUES.md)
Not deployed anywhere; form delivery, headers and HTTPS untested on a live host; Chromium only; no screen-reader or third-party accessibility audit; no images (none licensed or original yet). Demos are not for publication as real businesses.
