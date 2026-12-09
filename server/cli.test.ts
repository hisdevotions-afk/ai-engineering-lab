import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { completeCli, detectCli, resolveBin, validCliModel } from './cli';
import { installFakeClis } from './fake-cli';

let dir: string;
const saved = { ...process.env };
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ael-fake-'));
  const bins = installFakeClis(dir);
  process.env.AEL_CLAUDE_BIN = bins.claude;
  process.env.AEL_CODEX_BIN = bins.codex;
});
afterEach(() => {
  delete process.env.FAKE_MODE;
  delete process.env.FAKE_ECHO;
  delete process.env.FAKE_CODEX_ACCOUNT;
  process.env.ANTHROPIC_API_KEY = saved.ANTHROPIC_API_KEY ?? '';
  if (saved.ANTHROPIC_API_KEY === undefined) delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
});
afterAll(async () => {
  process.env = saved;
  await rm(dir, { recursive: true, force: true });
});

const req = { system: 'SISTEMA', prompt: 'PEDIDO', model: '', timeoutMs: 10_000 };
const echoed = async (kind: 'claude-cli' | 'codex-cli', over: Partial<typeof req> = {}) => {
  process.env.FAKE_ECHO = '1';
  return JSON.parse(await completeCli(kind, { ...req, ...over })) as {
    args: string[];
    cwd: string;
    anthropic: string | null;
    openai: string | null;
    mds: string | null;
    stdin: string;
  };
};

describe('Claude Code CLI', () => {
  it('chama sem ferramentas, sem sessão, com o prompt por stdin e o sistema por argumento', async () => {
    const r = await echoed('claude-cli');
    expect(r.args).toEqual(
      expect.arrayContaining([
        '-p',
        '--no-session-persistence',
        '--disable-slash-commands',
        '--strict-mcp-config',
      ]),
    );
    expect(r.args[r.args.indexOf('--tools') + 1]).toBe('');
    expect(r.args[r.args.indexOf('--system-prompt') + 1]).toBe('SISTEMA');
    expect(r.args).not.toContain('--model');
    expect(r.stdin).toBe('PEDIDO');
    expect(r.mds).toBe('1');
  });
  it('passa o modelo escolhido', async () => {
    const r = await echoed('claude-cli', { model: 'opus' });
    expect(r.args[r.args.indexOf('--model') + 1]).toBe('opus');
  });
  it('remove chaves de API do ambiente para não cair na cobrança por uso', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-ant-segredo';
    process.env.OPENAI_API_KEY = 'sk-oai-segredo';
    const r = await echoed('claude-cli');
    expect(r.anthropic).toBeNull();
    expect(r.openai).toBeNull();
  });
  it('roda num diretório vazio e o apaga ao terminar', async () => {
    const r = await echoed('claude-cli');
    expect(r.cwd).toContain('ael-cli-');
    expect((await readdir(tmpdir())).filter((n) => r.cwd.endsWith(n))).toEqual([]);
  });
  it('aguenta um prompt grande por stdin', async () => {
    const big = 'a'.repeat(300_000);
    expect((await echoed('claude-cli', { prompt: big })).stdin.length).toBe(300_000);
  });
});

describe('Codex CLI', () => {
  it('usa exec efêmero, somente leitura, saída em arquivo e prompt por stdin', async () => {
    const r = await echoed('codex-cli');
    expect(r.args).toEqual(
      expect.arrayContaining([
        'exec',
        '--ephemeral',
        '--skip-git-repo-check',
        '-s',
        'read-only',
        '-',
      ]),
    );
    expect(r.args).not.toContain('-m');
    expect(r.stdin).toContain('SISTEMA');
    expect(r.stdin).toContain('PEDIDO');
  });
  it.each(['api-key', 'signed-out', 'unknown'])(
    'recusa %s antes de gerar texto',
    async (account) => {
      process.env.FAKE_CODEX_ACCOUNT = account;
      expect(await detectCli('codex-cli')).toMatchObject({ installed: true, account });
      await expect(completeCli('codex-cli', req)).rejects.toThrow(/codex login/);
    },
  );
  it('passa o modelo e remove chaves de API', async () => {
    process.env.OPENAI_API_KEY = 'sk-oai-segredo';
    const r = await echoed('codex-cli', { model: 'gpt-5' });
    expect(r.args[r.args.indexOf('-m') + 1]).toBe('gpt-5');
    expect(r.openai).toBeNull();
  });
});

describe('falhas', () => {
  it('saída com erro mostra o código e o fim do stderr', async () => {
    process.env.FAKE_MODE = 'fail';
    await expect(completeCli('claude-cli', req)).rejects.toThrow(/código 3.*login expirado/s);
    await expect(completeCli('codex-cli', req)).rejects.toThrow(/Codex falhou/);
  });
  it('timeout mata o processo', async () => {
    process.env.FAKE_MODE = 'hang';
    const t = Date.now();
    await expect(completeCli('claude-cli', { ...req, timeoutMs: 400 })).rejects.toThrow(
      /demorou demais/,
    );
    expect(Date.now() - t).toBeLessThan(5_000);
  });
  it('cancelamento mata o processo', async () => {
    process.env.FAKE_MODE = 'hang';
    const c = new AbortController();
    const p = completeCli('claude-cli', { ...req, signal: c.signal });
    setTimeout(() => c.abort(), 200);
    await expect(p).rejects.toThrow(/cancelada/);
  });
  it('resposta enorme é cortada', async () => {
    process.env.FAKE_MODE = 'flood';
    await expect(completeCli('claude-cli', req)).rejects.toThrow(/limite de tamanho/);
  });
  it('modelo suspeito é recusado antes de executar nada', async () => {
    for (const m of ['--dangerously-skip-permissions', '-x', 'a b', 'a;rm', 'x'.repeat(81)])
      await expect(completeCli('claude-cli', { ...req, model: m })).rejects.toThrow(/inválido/);
    expect(validCliModel('')).toBe(true);
    expect(validCliModel('claude-sonnet-5-5')).toBe(true);
  });
  it('binário que não executa vira mensagem clara', async () => {
    const was = process.env.AEL_CLAUDE_BIN;
    process.env.AEL_CLAUDE_BIN = '/nao/existe/claude';
    await expect(completeCli('claude-cli', req)).rejects.toThrow(/Não consegui executar/);
    process.env.AEL_CLAUDE_BIN = was;
  });
});

describe('detectCli', () => {
  it('lê a versão e marca ausente quando não executa', async () => {
    expect(await detectCli('claude-cli')).toEqual({ installed: true, version: '9.9.9 (Fake CLI)' });
    const was = process.env.AEL_CODEX_BIN;
    process.env.AEL_CODEX_BIN = '/nao/existe/codex';
    expect(await detectCli('codex-cli')).toEqual({ installed: false });
    process.env.AEL_CODEX_BIN = was;
  });
});

describe('Windows (atalhos .cmd do npm)', () => {
  let win: string;
  let bins: { claude: string; codex: string };
  beforeAll(async () => {
    win = await mkdtemp(join(tmpdir(), 'ael-win-'));
    bins = installFakeClis(win, true);
  });
  afterEach(() => {
    process.env.AEL_CLAUDE_BIN = join(dir, 'claude');
    process.env.AEL_CODEX_BIN = join(dir, 'codex');
  });
  afterAll(() => rm(win, { recursive: true, force: true }));

  it('no win32 acha o .exe ou o .cmd e ignora o script sh sem extensão', async () => {
    await writeFile(join(win, 'claude'), '#!/bin/sh\n');
    expect(resolveBin('claude-cli', { PATH: win }, 'win32')).toBe(bins.claude);
    await writeFile(join(win, 'claude.exe'), '');
    expect(resolveBin('claude-cli', { PATH: win }, 'win32')).toBe(join(win, 'claude.exe'));
    await rm(join(win, 'claude.exe'));
  });
  it('executa o Claude Code pelo .cmd sem shell, com o prompt de sistema multilinha intacto', async () => {
    process.env.AEL_CLAUDE_BIN = bins.claude;
    const system = 'linha 1\nlinha "2" & echo %PATH% | del *';
    const r = await echoed('claude-cli', { system });
    expect(r.args[r.args.indexOf('--system-prompt') + 1]).toBe(system);
    expect(r.args[r.args.indexOf('--tools') + 1]).toBe('');
    expect(r.stdin).toBe('PEDIDO');
  });
  it('executa o Codex pelo .cmd, incluindo a checagem de login', async () => {
    process.env.AEL_CODEX_BIN = bins.codex;
    expect(await detectCli('codex-cli')).toMatchObject({ installed: true, account: 'chatgpt' });
    const r = await echoed('codex-cli');
    expect(r.stdin).toContain('PEDIDO');
  });
  it('recusa .cmd que não é atalho do npm em vez de cair no shell', async () => {
    const odd = join(win, 'outro.cmd');
    await writeFile(odd, '@echo off\r\nclaude.exe %*\r\n');
    process.env.AEL_CLAUDE_BIN = odd;
    await expect(completeCli('claude-cli', req)).rejects.toThrow(/não é um atalho do npm/);
  });
});
