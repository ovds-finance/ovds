---
inclusion: auto
name: integrations
description: MCP servers and dev-toolchain integrations for OVDS — Perplexity, Firecrawl, PostHog, Playwright, Composio. Triggers when the user mentions web search, scraping, analytics, E2E testing, automation, or any of those tool names.
---

# OVDS Integrations — MCP Servers & Dev Toolchain

Six MCP servers are registered in `.kiro/settings/mcp.json`. Each serves a distinct role in the OVDS development ecosystem.

---

## MCP Server Map

| Server key | Binary | Role |
|---|---|---|
| `ovds` | `node packages/ovds-mcp/dist/index.js` | OVDS/Ovds accounting operations |
| `perplexity` | `uvx mcp-server-perplexity` | Real-time AI web search, regulatory Q&A |
| `firecrawl` | `uvx firecrawl-mcp` | High-fidelity web scraping & structured extraction |
| `posthog` | `uvx mcp-server-posthog` | Product analytics, feature flags, HogQL queries |
| `playwright` | `npx @playwright/mcp@latest` | Browser automation, E2E actions, screenshots |
| `composio` | `uvx composio-mcp` | 250+ SaaS action triggers (GitHub, Slack, Jira…) |

> **Restart MCP servers after config changes:** Command Palette → `MCP: Reconnect Servers`

---

## Perplexity — Real-Time AI Search

**Use when:** you need up-to-date regulatory information (VAT rates, MoR directives, PFSA changes, IFRS amendments) without manual browsing.

**Env var required:** `PERPLEXITY_API_KEY`

**Toolchain adapter:** `@ovds/codename-suite/integrations/perplexity` → `PerplexityAdapter`

```ts
import { createPerplexity } from '@ovds/codename-suite/integrations/perplexity';
const perplexity = createPerplexity();
const result = await perplexity.askTax('What is the current PAYE filing deadline in Ethiopia?');
console.log(result.answer, result.citations);
```

**OVDS-specific helper:** `askTax()` auto-scopes search to `mor.gov.et`, `pfsa.gov.et`, `ifrs.org`.

---

## Firecrawl — Web Scraping & Document Extraction

**Use when:** scraping JS-rendered pages, converting documentation sites to markdown for AI pipelines, or mapping competitor sites.

**Env var required:** `FIRECRAWL_API_KEY`

**Toolchain adapter:** `@ovds/codename-suite/integrations/firecrawl` → `FirecrawlAdapter`

```ts
import { createFirecrawl } from '@ovds/codename-suite/integrations/firecrawl';
const fc = createFirecrawl();

// Single page → markdown
const page = await fc.scrape('https://mor.gov.et/tax-rates', { formats: ['markdown'] });

// Full site crawl
const crawlId = await fc.crawl('https://Ovds.com/docs', { maxDepth: 3, limit: 100 });
const status  = await fc.getCrawlStatus(crawlId); // poll until status === 'completed'

// AI-powered structured extraction
const data = await fc.extract(['https://example.com/vat-guide'], schema, 'Extract VAT rates by category');
```

**Scrapling vs Firecrawl:** Use built-in `Scrapling` for static HTML with CSS selectors. Use `FirecrawlAdapter` when the target requires JavaScript rendering or you need LLM-powered extraction.

---

## PostHog — Product Analytics

**Use when:** querying usage trends, checking feature flag state, or running HogQL queries against analytics data in scripts or CI.

**Env vars required:** `POSTHOG_API_KEY`, `POSTHOG_PROJECT_ID`, optionally `POSTHOG_HOST`

**Toolchain adapter:** `@ovds/codename-suite/integrations/posthog` → `PostHogAdapter`

```ts
import { createPostHog } from '@ovds/codename-suite/integrations/posthog';
const ph = createPostHog();

// Check a feature flag
const flag = await ph.getFeatureFlag('vat-batch-filing');
console.log(flag?.active, flag?.rollout_percentage);

// Run a HogQL query
const { results, columns } = await ph.query(
  "SELECT event, count() FROM events WHERE event = '$pageview' GROUP BY event"
);
```

> **For event capture in production frontends** — use the PostHog browser/node SDK directly, NOT this adapter. This adapter is read-only query tooling for scripts.

---

## Playwright — Browser Automation & E2E

**Use when:** automating browser interactions in dev scripts, capturing design-system screenshots, or as a Scrapling fallback for heavily JS-rendered pages.

**No API key needed.** Requires `playwright` package: `pnpm add -Dw playwright`

**Toolchain adapter:** `@ovds/codename-suite/integrations/playwright` → `createPlaywrightScraper()`

```ts
import { createPlaywrightScraper } from '@ovds/codename-suite/integrations/playwright';
const scraper = await createPlaywrightScraper({ headless: true });

// Scrape a JS-rendered page
const result = await scraper.scrape('https://app.ovds.local/dashboard', {
  waitFor: 'networkidle',
  screenshot: true,
});

// Custom automation
const data = await scraper.withPage('https://etax.mor.gov.et', async (page) => {
  await page.fill('#tin', '000123456');
  await page.click('button[type="submit"]');
  return page.textContent('.result');
});

await scraper.close();
```

> **E2E test suites** live under `apps/*/e2e/` and import `@playwright/test` directly — they do NOT use this adapter.

---

## Composio — SaaS Action Automation

**Use when:** triggering GitHub issues, Slack alerts, Jira tasks, or any of 250+ SaaS actions from AI agent pipelines or CI scripts.

**Env var required:** `COMPOSIO_API_KEY`

**Toolchain adapter:** `@ovds/codename-suite/integrations/composio` → `ComposioAdapter`

```ts
import { createComposio } from '@ovds/codename-suite/integrations/composio';
const composio = createComposio();

// Create a GitHub issue when a tax filing anomaly is detected
await composio.execute({
  action: 'GITHUB_CREATE_ISSUE',
  params: {
    owner: 'ovds-org',
    repo:  'ovds',
    title: '[Anomaly] Unusual VAT filing pattern detected',
    body:  'Automated report from OVDS fraud engine...',
    labels: ['anomaly', 'vat'],
  },
  entityId: 'ci-pipeline',
});

// Send a Slack alert
await composio.execute({
  action: 'SLACK_SENDS_A_MESSAGE_TO_A_SLACK_CHANNEL',
  params: { channel: '#ovds-alerts', message: 'Month-end VAT batch processed ✅' },
  entityId: 'ci-pipeline',
});
```

---

## Environment Variables Summary

Add these to your `.env` or CI secrets. **Never commit real keys.**

```env
# Perplexity
PERPLEXITY_API_KEY=pplx-...

# Firecrawl
FIRECRAWL_API_KEY=fc-...

# PostHog (Personal API key, NOT the project write key)
POSTHOG_API_KEY=phx_...
POSTHOG_PROJECT_ID=12345
POSTHOG_HOST=https://app.posthog.com   # or your self-hosted URL

# Composio
COMPOSIO_API_KEY=...
```

---

## Architecture Boundary

All adapters in `packages/codename-suite/src/integrations/` are **dev-toolchain-only**:

- Imported only in: scripts, Kiro agent pipelines, CLI tools, CI automation
- Never imported in: `apps/backend/`, `packages/modules/`, `apps/frontend/`, or any production package
- `@ovds/codename-suite` is `private: true` — it cannot be published or depended upon by production runtime packages

This boundary is enforced by `packages/codename-suite/package.json: "private": true`.
