import { readFileSync, readdirSync } from 'fs';
import * as path from 'path';

import { describe, it, expect } from 'vitest';

/**
 * AGENTS.md §1.4 regression guard: every `socket.emit('joinRoom', ...)` must
 * pass an object payload `{ room: '<name>' }`. The backend gateway
 * destructures `payload.room` and silently drops bare-string payloads, so a
 * string argument leaves the client in no room with no error anywhere.
 *
 * Static source scan, same style as backend route-registry.spec.ts.
 */

const SRC_ROOT = path.resolve(__dirname, '..');

function findSourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'test') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...findSourceFiles(full));
    } else if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx'))) {
      found.push(full);
    }
  }
  return found;
}

interface JoinRoomEmit {
  file: string;
  line: number;
  payloadStartsWithBrace: boolean;
}

function collectJoinRoomEmits(): JoinRoomEmit[] {
  const emits: JoinRoomEmit[] = [];

  for (const file of findSourceFiles(SRC_ROOT)) {
    const source = readFileSync(file, 'utf8');
    const pattern = /emit\(\s*['"]joinRoom['"]\s*,/g;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(source)) !== null) {
      let i = match.index + match[0].length;
      while (i < source.length && /\s/.test(source[i])) i++;
      emits.push({
        file: path.relative(SRC_ROOT, file),
        line: source.slice(0, match.index).split('\n').length,
        payloadStartsWithBrace: source[i] === '{',
      });
    }
  }

  return emits;
}

describe('frontend realtime joinRoom contract (AGENTS §1.4)', () => {
  const emits = collectJoinRoomEmits();

  it('finds at least one real joinRoom emit (non-vacuous)', () => {
    const hook = readFileSync(path.join(SRC_ROOT, 'hooks', 'useWebSocket.ts'), 'utf8');
    expect(hook).toMatch(/emit\(\s*['"]joinRoom['"]/);
    expect(emits.length).toBeGreaterThan(0);
  });

  it('every joinRoom emit passes an object payload { room }', () => {
    const offenders = emits
      .filter((e) => !e.payloadStartsWithBrace)
      .map((e) => `  ${e.file}:${e.line} — emit('joinRoom', <non-object>)`);

    expect(
      offenders,
      "Bare-string joinRoom payloads are silently dropped by the gateway:\n" + offenders.join('\n'),
    ).toEqual([]);
  });
});
