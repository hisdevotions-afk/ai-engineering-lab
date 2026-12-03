import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from './app';

let root: string;
let server: Server;
let port: number;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'ael-app-'));
  await mkdir(join(root, 'dist', 'assets'), { recursive: true });
  await writeFile(join(root, 'dist', 'index.html'), '<!doctype html><title>app</title>');
  await writeFile(join(root, 'dist', 'assets', 'a.js'), 'console.log(1)');
  await writeFile(join(root, 'segredo.txt'), 'fora do dist');
  server = createServer(createApp({ dataDir: join(root, 'data'), distDir: join(root, 'dist') }));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise((r) => server.close(r));
  await rm(root, { recursive: true, force: true });
});

/** Requisição crua: o fetch normaliza `..` no caminho e esconderia o ataque. */
const get = (path: string, method = 'GET') =>
  new Promise<{ status: number; text: string; headers: Record<string, unknown> }>(
    (resolve, reject) => {
      const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
        let text = '';
        res.on('data', (d) => (text += d));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, text, headers: res.headers }));
      });
      req.on('error', reject);
      req.end();
    },
  );

describe('servidor estático', () => {
  it('serve o index na raiz e em rotas do SPA, sem cache', async () => {
    for (const p of ['/', '/aprender/medir', '/meu-grafo']) {
      const r = await get(p);
      expect(r.status).toBe(200);
      expect(r.text).toContain('<title>app</title>');
      expect(r.headers['cache-control']).toBe('no-cache');
    }
  });
  it('assets são imutáveis e têm o tipo certo', async () => {
    const r = await get('/assets/a.js');
    expect(r.status).toBe(200);
    expect(String(r.headers['content-type'])).toMatch(/javascript/);
    expect(String(r.headers['cache-control'])).toMatch(/immutable/);
  });
  it('asset inexistente é 404 de verdade, não cai no index', async () => {
    expect((await get('/assets/nao-existe.js')).status).toBe(404);
  });
  it('não sai do diretório dist (fuga de caminho)', async () => {
    for (const p of [
      '/../segredo.txt',
      '/%2e%2e/segredo.txt',
      '/assets/../../segredo.txt',
      '/..%2fsegredo.txt',
    ]) {
      const r = await get(p);
      expect(r.text, p).not.toContain('fora do dist');
    }
  });
  it('só aceita GET e HEAD fora da API, e HEAD não manda corpo', async () => {
    expect((await get('/', 'POST')).status).toBe(405);
    const head = await get('/', 'HEAD');
    expect(head.status).toBe(200);
    expect(head.text).toBe('');
  });
  it('envia cabeçalhos de segurança', async () => {
    const r = await get('/');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-frame-options']).toBe('DENY');
  });
  it('encaminha /api para a API', async () => {
    const r = await get('/api/status');
    expect(r.status).toBe(200);
    expect(JSON.parse(r.text)).toHaveProperty('llm');
  });
});
