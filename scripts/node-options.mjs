/**
 * node-options.mjs — NODE_OPTIONS hygiene for workspace scripts.
 *
 * Inspector flags (--inspect / --inspect-brk / --inspect-port) must never be
 * forwarded to child Node processes spawned by dev/build scripts: a debug
 * terminal (e.g. VS Code JavaScript Debug Terminal) injects them into
 * NODE_OPTIONS, and every spawned parent+child then prints
 * "Debugger listening on ws://127.0.0.1:9229/..." and collides on port 9229
 * ("Starting inspector on 127.0.0.1:9229 failed: address already in use").
 * Intentional debugging passes --inspect as an explicit argv flag to the
 * target process (e.g. `nest start --debug`), which these helpers never touch.
 */

const INSPECT_RE = /^--inspect(-brk|-port)?(=|$)/;
const INSPECT_BARE = new Set(['--inspect', '--inspect-brk', '--inspect-port']);

/** Split a NODE_OPTIONS string into tokens with all inspector flags removed. */
export function sanitizeNodeOptions(value) {
  const flags = String(value ?? '')
    .split(/\s+/)
    .map((f) => f.trim())
    .filter(Boolean);
  return flags
    .filter((flag, i) => {
      if (INSPECT_RE.test(flag)) return false;
      // `--inspect 9229` separate-arg form: drop the value token too.
      if (INSPECT_BARE.has(flags[i - 1])) return flag.startsWith('-');
      return true;
    })
    .join(' ');
}
