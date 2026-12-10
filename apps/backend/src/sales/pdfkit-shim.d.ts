/**
 * Minimal ambient type shim for pdfkit.
 *
 * This file exists so the TypeScript compiler does not error while pdfkit is
 * not yet installed (the package is added to package.json but requires a fresh
 * `pnpm install` to populate node_modules).
 *
 * Once `pnpm install` runs and @types/pdfkit is available, the proper types
 * will take precedence over this shim and this file can be deleted.
 *
 * Install: pnpm add pdfkit && pnpm add -D @types/pdfkit --filter @ovds/backend
 */
declare module 'pdfkit' {
   
  const PDFDocument: any;
  export = PDFDocument;
}
