/**
 * @ovds/contracts/browser — browser-safe barrel
 *
 * This entry point exports only the router contracts and Zod schemas.
 * It deliberately omits the NestJS filters, pipes, and interceptors which
 * import from @nestjs/common and would pull Node.js-only code (stream,
 * crypto, net, …) into the browser bundle.
 *
 * Vite's frontend alias for @ovds/contracts points here instead of index.ts.
 */

// ── Router contract (oRPC) ────────────────────────────────────────────────────
export * from './router/index';

// ── Hand-crafted Zod schemas ──────────────────────────────────────────────────
export * from './schemas/index';
