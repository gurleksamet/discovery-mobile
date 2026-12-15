# Discovery research engine

- The European Istanbul scope is defined independently in `europe-districts.json` (25 districts).
- `research_plan.py` creates a large rotating district × category × service query queue and gives every district a turn in each batch.
- `search_discover.py` performs rate-limited public Bing RSS searches. Search mentions and public profile URLs are **candidates**, not verified profiles.
- `discover.py` scans configured public institutional/community sites subject to HTTPS and robots.txt.
- `frontier.py` expands the public source frontier conservatively.
- `official.py` applies lightweight syntax/relevance/category classification; it does not open every Instagram profile.
- `validate.py` deduplicates handles and checks candidate/source consistency only. It is not an account verification gate.
- Profile health checks are intentionally not part of the hourly publish path. Transient or blocked Instagram responses must never remove candidates.
- The scheduled workflow rotates research every hour at minute 50, preserves state in the repository, and publishes additions to the existing main-branch catalog.
- No private profiles, follower lists, login-gated pages, or bypass methods are collected.

## Limits and interpretation

Search engine results are incomplete and ranking-dependent. A candidate mention does not prove that the account is active or located in the district. District assignment comes from the query/source context and should be treated as a discovery hint unless separately supported by public business information. The workflow reports query attempts and candidate counts; it must not label candidates as verified.
