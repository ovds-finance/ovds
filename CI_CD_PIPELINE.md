# OVDS CI/CD Pipeline Documentation

## Overview

This document describes the continuous integration and deployment pipeline for the Online VAT Declaration System (OVDS).

## Pipeline Architecture

```
┌─────────────────┐
│   Push/PR       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  CI Pipeline    │  (ci.yml)
│  • TypeCheck    │
│  • Lint         │
│  • Test         │
│  • Build        │
│  • Arch Check   │
│  • Bundle Audit │
│  • Security     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Deploy         │  (deploy.yml)
│  • Staging      │
│  • Production   │
│  • Blue-Green   │
│  • Rollback     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Release        │  (release.yml)
│  • Versioning   │
│  • Changelog    │
│  • Docker Images│
│  • GitHub Release│
└─────────────────┘
```

## Workflows

### 1. CI Pipeline (`.github/workflows/ci.yml`)

**Triggers:** Push to `main`/`develop`, Pull Requests

**Jobs:**
| Job | Description | Parallel |
|-----|-------------|----------|
| `setup` | Install dependencies with pnpm cache | - |
| `prisma-generate` | Generate Prisma client | - |
| `typecheck` | TypeScript type checking | 4 workers |
| `lint` | ESLint | 4 workers |
| `test` | Vitest/Jest unit tests | 4 workers |
| `build` | Build all 8 applications | 8 workers |
| `architecture-check` | Nx boundary rules validation | - |
| `bundle-audit` | Bundle size budgets | - |
| `security-audit` | pnpm/pnpm vulnerability scan | - |

**Artifacts:** Build outputs uploaded (7-day retention)

### 2. PR Validation (`.github/workflows/pr-validation.yml`)

**Triggers:** Pull Request opened/synchronized

**Jobs:**
| Job | Description |
|-----|-------------|
| `pr-checks` | Full validation on PR |
| `affected-checks` | Only affected projects (faster) |
| `pr-size-check` | Warn if PR > 100 files |

**Features:**
- Nx affected commands for faster feedback
- Automatic PR comment with results
- Console.log/TODO detection

### 3. Deploy Pipeline (`.github/workflows/deploy.yml`)

**Triggers:** Manual dispatch, Version tags (`v*`)

**Environments:** `staging`, `production`

**Deployment Strategy:**
- **Staging:** Rolling deployment
- **Production:** Blue-Green deployment with automatic rollback

**Jobs:**
| Job | Description |
|-----|-------------|
| `pre-deploy-checks` | Full validation before deploy |
| `build-and-package` | Build + Docker images to GHCR |
| `deploy-staging` | SSH deploy to staging |
| `deploy-production` | Blue-green deploy to production |
| `rollback` | Automatic rollback on failure |
| `notify-deployment` | Slack/Discord notifications |

**Required Secrets:**
```bash
# Staging
STAGING_HOST
STAGING_USER
STAGING_SSH_KEY
STAGING_PORT

# Production
PRODUCTION_HOST
PRODUCTION_USER
PRODUCTION_SSH_KEY
PRODUCTION_PORT

# Notifications
SLACK_WEBHOOK_URL
DISCORD_WEBHOOK_URL
```

### 4. Release Pipeline (`.github/workflows/release.yml`)

**Triggers:** Manual dispatch

**Features:**
- Semantic versioning (patch/minor/major/prerelease)
- Automatic changelog generation
- Docker images with version tags + `latest`
- GitHub Release with artifacts

### 5. Security Scanning (`.github/workflows/security-scanning.yml`)

**Triggers:** Push, PR, Weekly schedule

**Scans:**
- CodeQL (SAST)
- Dependency vulnerabilities (pnpm/pnpm audit)
- Container images (Trivy)
- Secrets (TruffleHog)
- License compliance

### 6. Dependency Updates (`.github/workflows/dependency-updates.yml`)

**Triggers:** Weekly (Monday 2 AM), Manual

**Features:**
- Grouped updates (dev, nx, react, nestjs, prisma)
- Automated PR creation
- Verification (typecheck, lint, test)

### 7. Preview Deployments (`.github/workflows/preview-deployment.yml`)

**Triggers:** Pull Request opened/synchronized

**Features:**
- Deploys affected apps only
- Automatic PR comment with preview URL
- Cleanup on PR close

## Docker Images

### Multi-stage Builds

| Application | Base Image | Stages |
|-------------|------------|--------|
| `backend` | node:22-alpine | builder → runner |
| `pos-pwa` | node:22-alpine | builder → runner |
| Frontends | node:22-alpine → nginx:alpine | builder → runner |

### Image Tags

| Tag | Description |
|-----|-------------|
| `sha-<commit>` | Commit SHA (CI) |
| `pr-<number>` | PR preview |
| `v<version>` | Release version |
| `latest` | Latest release |

### Registry

All images pushed to: `ghcr.io/<org>/ovds/<app>:<tag>`

## Infrastructure Requirements

### Staging Server
- Docker + Docker Compose
- SSH access for GitHub Actions
- Domain: `staging.ovds.com.et`

### Production Servers (Blue-Green)
- Two identical environments (blue/green)
- Nginx/Load balancer for traffic switching
- Domain: `ovds.com.et`

### Database
- PostgreSQL 16+ (managed externally)
- Connection pooling (PgBouncer recommended)
- Automated backups

### Redis
- Redis 7+ (managed externally)
- Persistence enabled

### SSL Certificates
- Let's Encrypt via certbot
- Wildcard: `*.ovds.com.et`

## Local Development

### Run Full CI Locally
```bash
# TypeCheck
pnpm nx run-many --target=typecheck --all --parallel=4

# Lint
pnpm nx run-many --target=lint --all --parallel=4

# Test
pnpm nx run-many --target=test --all --parallel=4

# Build
pnpm nx run-many --target=build --all --parallel=8 --prod

# Architecture Check
pnpm check:arch

# Bundle Audit
pnpm bundle:audit

# Security Audit
pnpm audit --prod --audit-level=high
```

### Docker Build Locally
```bash
# Build all images
docker compose build

# Run locally
docker compose up -d
```

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| TypeCheck fails | Run `pnpm nx run-many --target=typecheck --all` locally |
| Lint fails | Run `pnpm nx run-many --target=lint --all --fix` |
| Tests fail | Run specific test: `pnpm nx test <project>` |
| Build fails | Check `nx report` for dependency graph |
| Deploy fails | Check SSH connectivity, secrets, Docker daemon |

### Debugging Failed Workflows

1. Check workflow logs in GitHub Actions
2. Download artifacts for inspection
3. Re-run with `workflow_dispatch` for manual debugging
4. Use `act` for local GitHub Actions simulation

## Best Practices

1. **Keep PRs small** - Use affected commands for faster CI
2. **Write tests** - Unit tests for business logic, integration for APIs
3. **Update dependencies weekly** - Review dependabot PRs
4. **Use semantic commits** - Enables automatic changelog
5. **Tag releases** - `git tag v2.0.1 && git push origin v2.0.1`
6. **Monitor deployments** - Check smoke test results

## Migration Checklist

When adding new applications:

- [ ] Add `project.json` with build/lint/test/typecheck targets
- [ ] Create `Dockerfile` (multi-stage for Node, nginx for React)
- [ ] Create `.dockerignore`
- [ ] Add nginx config in `nginx/conf.d/`
- [ ] Add service to `docker-compose.yml`
- [ ] Update deploy workflow with new service
- [ ] Add health endpoint (`/health`)
- [ ] Update architecture rules in `nx.json`