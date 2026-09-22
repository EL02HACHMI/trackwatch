# Deployment

## Production Topology

- Frontend: Vercel, Render static/Node, Fly.io or another Node-capable host.
- API: Render, Railway, Fly.io, AWS ECS or Kubernetes.
- Worker: independent service with no public ingress.
- Database: managed PostgreSQL with automated backups.
- Queue: managed Redis or Upstash-compatible Redis.

## Backups

Enable daily PostgreSQL backups, point-in-time recovery where available and a restore drill at least quarterly. Retain short-term backups for operational recovery and longer-term backups according to the privacy policy.

## CI/CD

The included GitHub Action runs install, Prisma generation, type checks, tests and builds. Add provider-specific deployment steps after secrets are configured in GitHub Actions.
