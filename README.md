# TrackWatch

TrackWatch is a production-oriented SaaS skeleton for monitoring public web prices, availability, content and structured values. It is organized as a monorepo with a Next.js frontend, NestJS API, BullMQ worker, PostgreSQL, Redis, Prisma, shared security utilities, Docker, tests and deployment documentation.

## Architecture

Browser -> Next.js web -> NestJS API -> PostgreSQL.

The API never performs tracker checks inline. It validates requests, persists intent and enqueues jobs in Redis. The worker resolves DNS, applies SSRF protections, fetches public pages with strict limits, extracts values, normalizes them, compares conditions, records history and creates notifications.

## Quick Start

```bash
npm install
npm run db:generate
docker compose up postgres redis
npm run db:migrate
npm run db:seed
npm run dev
```

Or run the full stack:

```bash
docker compose up --build
```

The web app runs on `http://localhost:3000`, the API on `http://localhost:4000`, and Swagger is available at `http://localhost:4000/docs`.

## Main Workspaces

- `apps/web`: Next.js App Router frontend with SaaS landing, auth screens, dashboard, tracker creation and settings.
- `apps/api`: NestJS API with authentication, tracker management, page analysis, Swagger, health checks and queue dispatch.
- `apps/worker`: BullMQ worker that performs page checks and reschedules trackers.
- `packages/database`: Prisma schema, generated client and seed data.
- `packages/shared`: Zod contracts, URL security, value parsing and condition evaluation.

## Security Model

- User URLs are treated as hostile.
- Only `http` and `https` are accepted.
- Localhost, private ranges, link-local ranges, loopback, multicast and cloud metadata endpoints are blocked.
- DNS is resolved before requests and after each redirect.
- Redirect count, response size, content type and timeout are limited.
- Passwords are hashed with Argon2id.
- API keys and webhook secrets are designed to be stored hashed or encrypted.
- Error responses use a stable shape and do not expose stack traces in production.

## Environment

Copy `.env.example` to `.env` for local development and replace secrets before any production deployment.

## Testing

```bash
npm test
npm run typecheck
```

Current tests cover SSRF URL validation, value parsing and condition comparison. The structure is ready for API integration tests and Playwright E2E tests.

## Deployment Notes

Use managed PostgreSQL and Redis in production. Run `api` and `worker` as separate services. Configure Stripe and email providers only through backend environment variables. Never expose secrets to the frontend.
