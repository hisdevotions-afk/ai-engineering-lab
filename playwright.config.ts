import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';
import { installFakeClis } from './server/fake-cli';

// CLIs falsos: o e2e nunca chama o Claude Code nem o Codex reais (cota da assinatura de quem roda).
const bins = installFakeClis(resolve('.e2e-bin'));

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // os testes compartilham a configuração (motor de IA) do mesmo servidor local
  workers: 1,
  use: { baseURL: 'http://localhost:4173', locale: 'pt-BR' },
  webServer: {
    command:
      "node -e \"require('fs').rmSync('.e2e-data',{recursive:true,force:true})\" && npm run build && npm run preview",
    env: {
      AEL_DATA_DIR: '.e2e-data',
      AEL_CLAUDE_BIN: bins.claude,
      AEL_CODEX_BIN: bins.codex,
    },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
