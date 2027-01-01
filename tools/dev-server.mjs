// The dev server a check looks at: Vite, run by Node itself (npx would put a shell in between, which goes on when npx
// is stopped). It takes a free port unless one is asked for, so that two checks can run at the same time, and stops when
// the script ends, however that comes about.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), VITE = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
const freePort = () => new Promise((done, fail) => { const s = createServer(); s.once('error', fail); s.listen(0, () => { const { port } = s.address(); s.close(() => done(port)); }); });

/** Starts it and waits until it answers: its address, with no slash at the end. `heard(text)` is told what it prints. */
export async function devServer(port, heard) {
  const at = Number(port) || await freePort(), base = `http://localhost:${at}`;
  const vite = spawn(process.execPath, [VITE, '--port', String(at), '--strictPort', '--clearScreen', 'false'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '', ended = false;
  for (const out of [vite.stdout, vite.stderr]) out.on('data', (d) => { log += d; heard?.(String(d)); });
  vite.once('exit', () => { ended = true; });
  process.on('exit', () => vite.kill('SIGKILL'));
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => process.exit(130));
  for (const t0 = Date.now(); Date.now() - t0 < 90000 && !ended; await new Promise((r) => setTimeout(r, 300))) {
    try { if (/ready in/.test(log) && (await fetch(`${base}/`)).ok) return base; } catch { /* not yet */ }
  }
  throw new Error('the dev server did not start:\n' + log.slice(-2000));
}
