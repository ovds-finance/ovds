# OVDS CI/CD — Fix & Complete Core Pipeline (Kubernetes, Staging)

## Goal

Make the existing `ci.yml` + `cd.yml` actually work end-to-end for OVDS on GitHub Actions, deploying to a Kubernetes staging cluster via Kustomize. Leave the ~70 Kilo-fork leftover workflows untouched (out of scope).

## Current State (what exists)

- `ci.yml` — solid, OVDS-specific. Jobs: setup → prisma-generate → {typecheck, lint, test, architecture-check, security-audit} → build → bundle-audit → notify. Uses Node 22.12.0 / pnpm 9.15.9. **No changes needed except minor hardening below.**
- `cd.yml` — builds & pushes 6 Docker images to `ghcr.io/ovds-finance/ovds/*` (good), but:
  - Version drift: `NODE_VERSION: '20'`, `PNPM_VERSION: '9.4.0'` (should be 22.12.0 / 9.15.9).
  - `deploy-staging` job is a **placeholder** — only `echo` + commented `# kubectl apply ...`.
  - `deploy-production` + `rollback` jobs are placeholders too.
- `k8s/` — full Kustomize tree: `base/` (7 deployments + services + ingress + hpa + pdb + rbac + secrets + configmap) and `overlays/{staging,production,cloud,onpremise}/`.
  - **Bug:** `k8s/base/kustomization.yaml` lists `external-auditor-deployment.yaml` but the file on disk is `external-auditor-deployment.yaml`. Kustomize build will fail. Must fix.
  - **Placeholder org:** `overlays/staging/kustomization.yaml` `images:` block uses `ghcr.io/your-org/ovds/*` — must be `ghcr.io/ovds-finance/ovds/*` (matches what cd.yml pushes).
  - **Placeholder secrets:** `overlays/staging/secrets.env` is all `CHANGE_ME`. For real deploy, secrets must be injected from GitHub Secrets (not committed). Plan: switch overlay to consume a `secretGenerator` fed by a `secrets.env` written at CI time from `${{ secrets.* }}`, and add `secrets.env` to `.gitignore` (keep a `.example`).

## Decisions (confirmed with user)

- Scope: **Fix & complete core ci/cd** (no pruning of Kilo leftovers).
- Deploy target: **Kubernetes** (Kustomize → staging cluster).
- Environments: **staging only for now** (remove production + rollback jobs).

---

## Task List

### 1. Fix `cd.yml` version drift + triggers
- `env.NODE_VERSION: '20'` → `'22.12.0'`; `PNPM_VERSION: '9.4.0'` → `'9.15.9'` (match `ci.yml` and `apps/backend/Dockerfile`).
- Keep `on.push.branches: [main]` + `workflow_dispatch` (drop `tags: ['v*']` since production is removed; keep `workflow_dispatch` input `environment` default `staging` only, or remove the choice input entirely and hardcode staging).
- Add `concurrency: group: cd-staging, cancel-in-progress: false` to avoid overlapping deploys.

### 2. Harden `build-and-push` job
- Add `needs: []` (runs in parallel with nothing; it's the entry job). Keep.
- Add a `permissions: contents: read, packages: write` (already present).
- After build, **write the resolved image digests to a file** and upload as an artifact (`image-digests.json`) so the deploy job consumes immutable digests instead of mutable `latest`/`sha` tags. This is the k8s best practice (avoid `imagePullPolicy: Always` surprises).
- Tag images with `type=sha,prefix=sha-` + `type=raw,value=staging` (drop `latest`/`semver`/`pr` tags since prod is gone). Keep `cache-from/to: type=gha`.

### 3. Replace `deploy-staging` placeholder with real Kustomize deploy
New job `deploy-staging` (needs `build-and-push`, `environment: staging`):
1. Checkout.
2. `azure/setup-kubectl@v4` (or `imranismail/setup-kustomize@v2`) — pin versions.
3. Configure kubeconfig: write `${{ secrets.STAGING_KUBECONFIG }}` to `$HOME/.kube/config` (base64-decoded if stored base64). Add a guard step that fails fast with a clear message if the secret is empty.
4. Materialize secrets: write `k8s/overlays/staging/secrets.env` from GitHub secrets (DATABASE_URL, JWT_SECRET, JWT_REFRESH_SECRET, REDIS_URL, TELEBIRR_*, AWS_*, SMTP_*, SENTRY_DSN, GRAFANA_PASSWORD, etc. — full list in `secrets.env.example`). **Do not commit real values.**
5. `kubectl create namespace ovds-staging --dry-run=client -o yaml | kubectl apply -f -` (idempotent).
6. Pin images: `cd k8s/overlays/staging && kustomize edit set image <name>=<name>@<digest>` for each of the 7 images (backend, cloud-api, pos-pwa, portal, ovds-mor, frontend, external-auditor) using digests from the `image-digests.json` artifact. (Note: overlay currently lists `external-auditor` — rename to `external-auditor` to match base file; see task 4.)
7. `kubectl apply -k k8s/overlays/staging`.
8. `kubectl -n ovds-staging rollout status deployment/<name> --timeout=180s` for each deployment (backend, cloud-api, pos-pwa, portal, ovds-mor, frontend, external-auditor).
9. Smoke test: `kubectl -n ovds-staging run smoke-$GITHUB_RUN_ID --image=curlimages/curl --restart=Never --timeout=60s -- curl -sf http://ovds-backend:3000/api/health` (or a `curl` against the ingress host `https://staging.ovds.com.et/api/health` if public). Clean up pod after.
10. `if: always()` notify step (echo status; placeholder for Slack webhook `SLACK_WEBHOOK` optional).

### 4. Fix k8s manifests
- `k8s/base/kustomization.yaml`: change `- external-auditor-deployment.yaml` → `- external-auditor-deployment.yaml` (file exists under that name).
- `k8s/overlays/staging/kustomization.yaml`: replace all `ghcr.io/your-org/ovds/*` with `ghcr.io/ovds-finance/ovds/*`; rename `external-auditor` image entry → `external-auditor`.
- `k8s/overlays/staging/secrets.env`: keep as `secrets.env.example` (committed, all `CHANGE_ME`). Add `secrets.env` to `k8s/.gitignore` (or root `.gitignore`) so real values never get committed. The CI job writes the real `secrets.env` at runtime.
- Verify `kustomize build k8s/overlays/staging` succeeds locally (if kustomize available) or via a new CI lint step (see task 6).

### 5. Remove production + rollback jobs from `cd.yml`
- Delete `deploy-production` and `rollback` jobs entirely. Keep only `build-and-push` + `deploy-staging`.
- Remove `tags: ['v*']` trigger and the `version` workflow input. Keep `workflow_dispatch` with no inputs (or a single `environment` choice locked to `staging`).

### 6. Add a `kustomize-lint` guard to `ci.yml` (cheap, catches manifest bugs early)
- New job `kustomize-lint` in `ci.yml` (needs `setup`): `npx kustomize build k8s/overlays/staging >/dev/null` and same for `production`/`cloud`/`onpremise`. Fails the PR if a manifest is broken (like the `external-auditor` vs `external-auditor` bug). Add to `notify-success` needs list.

### 7. Documentation
- Create `.github/workflows/CD-SETUP.md` (or append to `.github/workflows/README.md`): list required GitHub secrets:
  - `STAGING_KUBECONFIG` (base64 of kubeconfig for staging cluster, scoped to `ovds-staging` namespace RBAC).
  - `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `REDIS_URL`, `TELEBIRR_PUBLIC_KEY`, `TELEBIRR_PRIVATE_KEY`, `TELEBIRR_MERCHANT_ID`, `AWS_REGION`, `AWS_KMS_KEY_ID`, `S3_BUCKET`, `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`, `SENTRY_DSN`, `GRAFANA_PASSWORD`.
  - Optional: `SLACK_WEBHOOK` for deploy notifications.
- Document the one-time cluster bootstrap: `kubectl create namespace ovds-staging`, RBAC for the deploy service account, image pull secret for ghcr (`kubectl -n ovds-staging create secret docker-registry ghcr-pull --docker-server=ghcr.io --docker-username=<bot> --docker-password=<PAT>`), and that DB/Redis are external/managed (per `docker-compose.yml` comments and k8s base excluding stateful DB).
- Note the `apps/public` image is referenced in `docker-compose.yml` and `ci.yml` build artifacts but **does not exist on disk** (per AGENTS.md) — exclude from cd.yml image set (already excluded; document why).

---

## Files to modify

| File | Change |
|---|---|
| `.github/workflows/cd.yml` | Version fix, remove prod/rollback, real kustomize deploy-staging, digest artifact |
| `.github/workflows/ci.yml` | Add `kustomize-lint` job + wire into `notify-success` |
| `k8s/base/kustomization.yaml` | `external-auditor-deployment.yaml` → `external-auditor-deployment.yaml` |
| `k8s/overlays/staging/kustomization.yaml` | `your-org` → `ovds-finance/ovds`; `external-auditor` → `external-auditor` |
| `k8s/overlays/staging/secrets.env` → `secrets.env.example` | Rename to example; add `k8s/.gitignore` for `secrets.env` |
| `.github/workflows/CD-SETUP.md` (new) | Secrets + cluster bootstrap docs |

## Validation

- `npx kustomize build k8s/overlays/staging` (local or CI `kustomize-lint` job) must succeed.
- `yamllint` / `actionlint` on `cd.yml` + `ci.yml` (optional local).
- Dry-run: trigger `workflow_dispatch` on a branch with `STAGING_KUBECONFIG` set to a kind/minikube cluster to verify rollout + smoke test.
- Confirm no `CHANGE_ME` or `your-org` remains in committed k8s manifests (`grep -rn "your-org\|CHANGE_ME" k8s/` should only hit `.example`).

## Out of scope

- Deleting/pruning the ~70 Kilo-fork workflows (test-vscode, publish-jetbrains, check-opencode-annotations, smoke-test, etc.).
- Production deploy + rollback (re-add later when prod cluster is ready).
- `apps/public` (doesn't exist).
- Real DB/Redis provisioning (external/managed).
- ArgoCD/Flux GitOps (future option).