# drift — Run blueprint-to-implementation drift analysis

## Usage

```sh
pnpm drift:analyze
pnpm drift:report
```

## Description

Compares the 100 blueprint design documents in `docs/blueprint/` against the
actual source code in `apps/` and `packages/`, classifies drift severity
(Critical/High/Medium/Low), and writes a report to `docs/DRIFT_REPORT.md`.

## Scripts

- `drift:analyze` — runs the comparison engine
- `drift:report` — opens/generates the drift report
