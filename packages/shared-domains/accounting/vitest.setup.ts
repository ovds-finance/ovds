import { vi } from 'vitest';

// Legacy specs were written against Jest globals (jest.fn / jest.spyOn);
// Vitest's `vi` is API-compatible for the used surface.
Object.assign(globalThis, { jest: vi });
