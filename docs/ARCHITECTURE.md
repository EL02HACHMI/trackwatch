# TrackWatch Architecture

## Services

- `web`: UI and public pages. It talks only to the API.
- `api`: authentication, authorization, tracker CRUD, page analysis, billing/webhook/API-key boundaries, queue dispatch.
- `worker`: isolated job processor for fetching and extracting external page values.
- `postgres`: source of truth.
- `redis`: queue backend and rate-limit support.

## Request Flow

1. User creates a tracker from the frontend.
2. API validates the URL and plan limits.
3. API stores the tracker and enqueues `tracker-checks`.
4. Worker performs the check with SSRF protections and fetch limits.
5. Worker saves `tracker_checks`, `tracker_values`, events and notifications.
6. Worker schedules the next check according to server-controlled plan limits.

## Security Priorities

The implementation favors security, reliability, maintainability, scalability and then user experience, in that order. All external content is untrusted data and is never executed as user code.
