import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import { CLAUDE_SCRIPT, CODEX_SCRIPT } from './server/fake-cli';

// CLIs falsos: o e2e nunca chama o Claude Code nem o Codex reais (cota da assinatura de quem roda).
const bin = resolve('.e2e-bin');
mkdirSync(bin, { recursive: true });
for (const [name, script] of [
  ['claude', CLAUDE_SCRIPT],
  ['codex', CODEX_SCRIPT],
] as const) {
  writeFileSync(resolve(bin, name), script);
  chmodSync(resolve(bin, name), 0o755);
}

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // os testes compartilham a configuração (motor de IA) do mesmo servidor local
  workers: 1,
  use: { baseURL: 'http://localhost:4173', locale: 'pt-BR' },
  webServer: {
    command: 'rm -rf .e2e-data && npm run build && npm run preview',
    env: {
      AEL_DATA_DIR: '.e2e-data',
      AEL_CLAUDE_BIN: resolve(bin, 'claude'),
      AEL_CODEX_BIN: resolve(bin, 'codex'),
    },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
