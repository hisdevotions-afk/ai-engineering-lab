// Ponte para os CLIs de assinatura (Claude Code, Codex). O CLI cuida do login e da cobrança; este app
// nunca lê nem guarda o token da conta. Cada chamada: sem shell, diretório vazio, prompt por stdin.
import { spawn } from 'node:child_process';
import { accessSync, constants, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, delimiter, dirname, join } from 'node:path';
import {
  CLI_PROVIDERS,
  CODEX_LOGIN_HINT,
  type CliProvider,
  type CliStatus,
  type CodexAccount,
} from '@/open/providers';

const STDOUT_LIMIT = 4 * 1024 * 1024;
const STDERR_LIMIT = 4 * 1024;
/** Variáveis que fariam o CLI cobrar por API em vez de usar a assinatura. */
const BILLING_ENV = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'OPENAI_API_KEY',
  'CODEX_API_KEY',
  'OPENAI_BASE_URL',
  'CODEX_BASE_URL',
];
const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;

export const validCliModel = (m: string) => m === '' || MODEL.test(m);

export function resolveBin(
  kind: CliProvider,
  env = process.env,
  platform = process.platform,
): string | undefined {
  const name = CLI_PROVIDERS[kind].command;
  const override = env[`AEL_${name.toUpperCase()}_BIN`];
  if (override) return override;
  // no Windows o npm também cria um script sh sem extensão, que o Windows não executa
  const win = platform === 'win32';
  const names = win ? [`${name}.exe`, `${name}.cmd`] : [name];
  for (const dir of [...(env.PATH ?? '').split(delimiter), join(homedir(), '.local', 'bin')]) {
    if (!dir) continue;
    for (const n of names) {
      const full = join(dir, n);
      try {
        accessSync(full, win ? constants.F_OK : constants.X_OK); // Windows não tem bit de execução
        return full;
      } catch {
        /* próximo candidato */
      }
    }
  }
  return undefined;
}

/**
 * O npm no Windows instala CLIs como .cmd, que o Node só executa com shell. Shell não serve aqui: o
 * prompt de sistema vai como argumento e tem quebras de linha, que o cmd.exe trata como fim de
 * comando. Então lê o alvo do shim do npm e executa direto, sem shell.
 */
export function launcher(bin: string): { cmd: string; pre: string[] } {
  if (!/\.(cmd|bat)$/i.test(bin)) return { cmd: bin, pre: [] };
  const m = [...readFileSync(bin, 'utf8').matchAll(/"%dp0%\\([^"]+)"\s+%\*/g)].at(-1);
  if (!m?.[1])
    throw new Error(
      `${basename(bin)} não é um atalho do npm. Aponte AEL_CLAUDE_BIN ou AEL_CODEX_BIN para o executável (.exe).`,
    );
  const target = join(dirname(bin), m[1].replaceAll('\\', '/'));
  return /\.[cm]?js$/i.test(target)
    ? { cmd: process.execPath, pre: [target] }
    : { cmd: target, pre: [] };
}

function childEnv(kind: CliProvider): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const k of BILLING_ENV) delete env[k];
  if (kind === 'claude-cli') env.CLAUDE_CODE_DISABLE_CLAUDE_MDS = '1';
  return env;
}

interface RunOptions {
  args: string[];
  stdin: string;
  timeoutMs: number;
  signal?: AbortSignal;
  cwd: string;
}

function run(
  bin: string,
  kind: CliProvider,
  o: RunOptions,
): Promise<{ stdout: string; code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const { cmd, pre } = launcher(bin);
    const child = spawn(cmd, [...pre, ...o.args], {
      cwd: o.cwd,
      env: childEnv(kind),
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let failure: Error | undefined;
    const kill = (e: Error) => {
      failure ??= e;
      child.kill('SIGKILL');
    };
    const timer = setTimeout(
      () => kill(new Error('O CLI demorou demais e foi interrompido.')),
      o.timeoutMs,
    );
    const onAbort = () => kill(new Error('Geração cancelada.'));
    o.signal?.addEventListener('abort', onAbort, { once: true });
    child.stdout.on('data', (d: Buffer) => {
      stdout += d.toString('utf8');
      if (stdout.length > STDOUT_LIMIT)
        kill(new Error('A resposta do CLI passou do limite de tamanho.'));
    });
    child.stderr.on('data', (d: Buffer) => {
      if (stderr.length < STDERR_LIMIT) stderr += d.toString('utf8');
    });
    child.on('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`Não consegui executar o CLI: ${e.message}`));
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      o.signal?.removeEventListener('abort', onAbort);
      if (failure) reject(failure);
      else resolve({ stdout, code, stderr });
    });
    child.stdin.on('error', () => {
      /* o CLI pode fechar o stdin antes de ler tudo; o erro real vem no close */
    });
    child.stdin.end(o.stdin);
  });
}

const tail = (s: string) => s.trim().split('\n').slice(-3).join(' ').slice(0, 300);

async function codexAccount(bin: string, cwd: string): Promise<CodexAccount> {
  try {
    const result = await run(bin, 'codex-cli', {
      args: ['login', 'status'],
      stdin: '',
      timeoutMs: 5_000,
      cwd,
    });
    const text = `${result.stdout}\n${result.stderr}`;
    if (result.code === 0 && /^Logged in using ChatGPT\s*$/im.test(text)) return 'chatgpt';
    if (result.code === 0 && /^Logged in using (an )?API key\b/im.test(text)) return 'api-key';
    if (/^Not logged in\s*$/im.test(text)) return 'signed-out';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export async function detectCli(kind: CliProvider): Promise<CliStatus> {
  const bin = resolveBin(kind);
  if (!bin) return { installed: false };
  const cwd = await mkdtemp(join(tmpdir(), 'ael-cli-'));
  try {
    const r = await run(bin, kind, { args: ['--version'], stdin: '', timeoutMs: 5_000, cwd });
    if (r.code !== 0) return { installed: false };
    return {
      installed: true,
      version: r.stdout.trim().split('\n')[0]?.slice(0, 60),
      ...(kind === 'codex-cli' ? { account: await codexAccount(bin, cwd) } : {}),
    };
  } catch {
    return { installed: false };
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

export async function completeCli(
  kind: CliProvider,
  req: { system: string; prompt: string; model: string; timeoutMs: number; signal?: AbortSignal },
): Promise<string> {
  const { label, hint } = CLI_PROVIDERS[kind];
  const bin = resolveBin(kind);
  if (!bin) throw new Error(`${label.split(' (')[0]} não encontrado neste computador. ${hint}`);
  if (!validCliModel(req.model)) throw new Error('Nome de modelo inválido.');
  const cwd = await mkdtemp(join(tmpdir(), 'ael-cli-'));
  try {
    if (kind === 'claude-cli') {
      const args = [
        '-p',
        '--output-format',
        'text',
        '--no-session-persistence',
        '--tools',
        '',
        '--disable-slash-commands',
        '--strict-mcp-config',
        '--setting-sources',
        '',
        '--system-prompt',
        req.system,
        ...(req.model ? ['--model', req.model] : []),
      ];
      const r = await run(bin, kind, {
        args,
        stdin: req.prompt,
        timeoutMs: req.timeoutMs,
        signal: req.signal,
        cwd,
      });
      if (r.code !== 0)
        throw new Error(`Claude Code falhou (código ${r.code}): ${tail(r.stderr || r.stdout)}`);
      return r.stdout.trim();
    }
    if ((await codexAccount(bin, cwd)) !== 'chatgpt') throw new Error(CODEX_LOGIN_HINT);
    const out = join(cwd, 'resposta.txt');
    const args = [
      'exec',
      '-c',
      'model_provider="openai"',
      '--ephemeral',
      '--skip-git-repo-check',
      '-s',
      'read-only',
      '-C',
      cwd,
      '-o',
      out,
      ...(req.model ? ['-m', req.model] : []),
      '-',
    ];
    const text = `${req.system}\n\nResponda apenas ao pedido abaixo, sem executar comandos nem ler arquivos.\n\n---\n\n${req.prompt}`;
    const r = await run(bin, kind, {
      args,
      stdin: text,
      timeoutMs: req.timeoutMs,
      signal: req.signal,
      cwd,
    });
    if (r.code !== 0)
      throw new Error(`Codex falhou (código ${r.code}): ${tail(r.stderr || r.stdout)}`);
    return (await readFile(out, 'utf8').catch(() => '')).trim();
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
