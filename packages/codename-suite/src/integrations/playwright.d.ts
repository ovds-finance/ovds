/**
 * Minimal ambient types for the optional `playwright` dependency.
 * Playwright is lazily imported at runtime (see playwright.ts); when it is
 * not installed the dynamic import throws a friendly error. This stub keeps
 * the compiler happy without forcing a heavyweight devDependency.
 */
declare module 'playwright' {
  export interface PwBrowserLike {
    launch(options?: unknown): Promise<unknown>;
  }
  export const chromium: PwBrowserLike;
  export const firefox: PwBrowserLike;
  export const webkit: PwBrowserLike;
}
