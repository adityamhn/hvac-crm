# LinkedIn Extension — Scraping Learnings

## v1–v3: CSS Selectors Failed
Tried `document.querySelector` on LinkedIn class names. All returned empty.
**Why**: LinkedIn's React app uses auto-generated class names (e.g. `ember-view`) that change on every deploy. No stable selectors exist.

## v3: Meta tags also absent
Tried `og:title` and similar meta tags. Not present for logged-in LinkedIn sessions.

## v4: Switched to `document.body.innerText`
Parsing all visible page text as lines avoids CSS selector fragility entirely.
This is equivalent to a user reading and copying the page — no scraping risk.

## v4 → v5: Company name repeats in innerText

**Bug**: Role extraction was broken because LinkedIn's innerText contains the company name TWICE:
```
Massachusetts Institute of Technology logo   ← img alt text (used to detect company)
Massachusetts Institute of Technology        ← visible company name text in DOM
Machine Learning Researcher                  ← actual job title (was being skipped)
```
The code set `expCompany` from the logo line, then picked up the repeated company name text as `role` instead of the actual title.

**Fix**: Added `if (l === expCompany) continue;` when scanning for role after the logo line.

## Headline vs Role
LinkedIn's profile headline (`ML @ MIT | NLP Lead @ Cohere Labs | Undergrad @ IITR '26`) is a personal branding string, not a job title. Almost nobody puts their actual role there.
**Rule**: Role must only come from the Experience section, never from the headline. If no Experience role is found, leave role blank.

## Backend CORS for Chrome Extension
Content scripts run in the `https://www.linkedin.com` origin context.
A backend with `allow_origins=["http://localhost:5173"]` will block all requests from the extension.
**Fix**: Must use `allow_origins=["*"]` in FastAPI's CORSMiddleware.

## Frontend Save Bug
Sending `next_step_due: ""` (empty string from a cleared date input) to the FastAPI backend
causes a silent 422 validation error because pydantic expects `Optional[date]`, not `""`.
**Fix**: Sanitize all empty strings to `undefined` before calling the update API so they're
omitted from the JSON payload. Date and int fields are especially important.
