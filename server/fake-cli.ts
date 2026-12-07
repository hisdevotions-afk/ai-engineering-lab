// Binários falsos de CLI para os testes (scripts Node executáveis em um diretório temporário).
import { chmod, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validBundle } from '@/open/fixtures';

const BUNDLE = JSON.stringify(validBundle());

const common = `#!/usr/bin/env node
const a = process.argv.slice(2);
if (a[0] === '--version') { console.log('9.9.9 (Fake CLI)'); process.exit(0); }
if (a[0] === 'login' && a[1] === 'status') {
  const account = process.env.FAKE_CODEX_ACCOUNT || 'chatgpt';
  if (account === 'chatgpt') console.log('Logged in using ChatGPT');
  if (account === 'api-key') console.log('Logged in using an API key');
  if (account === 'signed-out') console.error('Not logged in');
  process.exit(account === 'signed-out' ? 1 : 0);
}
const mode = process.env.FAKE_MODE || '';
if (mode === 'fail') { console.error('login expirado\\nrode: login'); process.exit(3); }
if (mode === 'hang') setTimeout(() => {}, 60000);
let stdin = '';
process.stdin.on('data', (d) => (stdin += d));
process.stdin.on('end', () => {
  if (mode === 'hang') return;
  if (mode === 'flood') { process.stdout.write('x'.repeat(5 * 1024 * 1024)); return; }
`;
const echo = `JSON.stringify({ args: a, cwd: process.cwd(), anthropic: process.env.ANTHROPIC_API_KEY ?? null, openai: process.env.OPENAI_API_KEY ?? null, mds: process.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS ?? null, stdin })`;
const answer = (sys: string) => `
  const sys = ${sys};
  if (process.env.FAKE_ECHO) return out(${echo});
  if (sys.startsWith('Você decide')) return out(JSON.stringify({ inScope: true, topic: 'MCP', reason: 'ok' }));
  if (sys.startsWith('Você é o professor')) return out(${JSON.stringify(BUNDLE)});
  return out(JSON.stringify({ notes: [] }));
`;

export const CLAUDE_SCRIPT = `${common}  const out = (t) => process.stdout.write(t);${answer("a[a.indexOf('--system-prompt') + 1] || ''")}});\n`;
export const CODEX_SCRIPT = `${common}  const fs = require('node:fs');
  const out = (t) => fs.writeFileSync(a[a.indexOf('-o') + 1], t);${answer('stdin')}});\n`;

export async function installFakeClis(dir: string) {
  await mkdir(dir, { recursive: true });
  const claude = join(dir, 'claude');
  const codex = join(dir, 'codex');
  await writeFile(claude, CLAUDE_SCRIPT);
  await writeFile(codex, CODEX_SCRIPT);
  await chmod(claude, 0o755);
  await chmod(codex, 0o755);
  return { claude, codex };
}
