// Modo aberto de ponta a ponta: servidor real + provedor falso compatível com OpenAI.
import { createServer, type Server } from 'node:http';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { validBundle } from '../src/open/fixtures';

const PORT = 4599;
let provider: Server;
let calls: string[] = [];

const completion = (content: string) => JSON.stringify({ choices: [{ message: { content } }] });

test.beforeAll(async () => {
  provider = createServer((req, res) => {
    // CORS: o navegador também chama o provedor direto, quando gera a trilha sem o servidor
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', '*');
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', () => {
      const body = JSON.parse(raw || '{}') as { messages?: { role: string; content: string }[] };
      const system = body.messages?.find((m) => m.role === 'system')?.content ?? '';
      const user = body.messages?.find((m) => m.role === 'user')?.content ?? '';
      let out: string;
      if (system.startsWith('Você decide se um tema')) {
        calls.push('scope');
        out = JSON.stringify(
          user.includes('bolo')
            ? { inScope: false, topic: 'bolo', reason: 'Receitas de bolo estão fora do escopo.' }
            : { inScope: true, topic: 'Terraform e módulos', reason: 'ok' },
        );
      } else if (system.startsWith('Você é o professor')) {
        calls.push('gen');
        out = JSON.stringify(validBundle());
      } else {
        calls.push('audit');
        out = JSON.stringify({
          notes: [
            {
              where: 'ia-base-do-tema · lição',
              severity: 'warn',
              text: 'Confirme a versão citada.',
            },
          ],
        });
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(completion(out));
    });
  });
  await new Promise<void>((r) => provider.listen(PORT, '127.0.0.1', r));
});
test.afterAll(async () => void (await new Promise((r) => provider.close(r))));
test.beforeEach(() => void (calls = []));

const configure = (request: APIRequestContext, on: boolean) =>
  request.put('/api/config', {
    data: on
      ? {
          provider: 'custom',
          baseUrl: `http://127.0.0.1:${PORT}/v1`,
          model: 'modelo-falso',
          apiKey: 'sk-fake-123456',
        }
      : { provider: 'none', baseUrl: '', model: '', apiKey: '' },
  });

const ask = async (page: Page, text: string) => {
  await page.goto('/');
  await page.getByRole('textbox').first().fill(text);
  await page.keyboard.press('Enter');
};

test('tema livre: gerar trilha → diagnóstico → plano com selo → lição com ressalvas', async ({
  page,
  request,
}) => {
  expect((await configure(request, true)).ok()).toBe(true);
  await ask(page, 'Terraform módulos reutilizáveis');
  await page.getByRole('button', { name: /Gerar trilha sobre/ }).click();

  await expect(page).toHaveURL(/aprender\/medir/, { timeout: 30_000 });
  expect(calls).toEqual(['scope', 'gen', 'audit']);

  // erra o diagnóstico de propósito para o plano incluir a base
  for (let i = 0; i < 10 && /aprender\/medir/.test(page.url()); i++) {
    await page.getByRole('radio', { name: /Concepção errada A/ }).check();
    await page.getByRole('radio', { name: /^50% ·/ }).check();
    await page.getByRole('button', { name: 'Responder', exact: true }).click();
    await page.getByRole('button', { name: /Próxima pergunta|Ver meu plano/ }).click();
  }
  await expect(page).toHaveURL(/aprender\/plano/);
  await expect(page.getByText('Gerado por IA · não revisado').first()).toBeVisible();

  await page.getByRole('button', { name: /Aceitar plano e começar/ }).click();
  await expect(page).toHaveURL(/aprender\/licao\/ia-/);
  await expect(page.getByText(/Gerado por IA · não revisado por humanos/)).toBeVisible();
  await page.getByText('Ver ressalvas e incertezas').click();
  await expect(page.getByText(/Confirme a versão citada/)).toBeVisible();

  // a chave nunca aparece no que o servidor devolve
  const status = await (await request.get('/api/status')).text();
  expect(status).not.toContain('sk-fake-123456');
  expect(status).toContain('"keySet":true');
});

test('a trilha gerada sobrevive a recarregar a página', async ({ page, request }) => {
  await configure(request, true);
  await ask(page, 'Terraform módulos reutilizáveis');
  await page.getByRole('button', { name: /Gerar trilha sobre/ }).click();
  await expect(page).toHaveURL(/aprender\/medir/, { timeout: 30_000 });
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: /Quero aprender: Conceito tema-meta/ }),
  ).toBeVisible();
});

test('tema fora do escopo é recusado com o motivo e nada é gerado', async ({ page, request }) => {
  await configure(request, true);
  await ask(page, 'receita de bolo de cenoura');
  await page.getByRole('button', { name: /Gerar trilha sobre/ }).click();
  await expect(page.getByText(/Receitas de bolo estão fora do escopo/)).toBeVisible();
  expect(calls).toEqual(['scope']);
  await expect(page).toHaveURL(/localhost:4173\/$/);
});

test('sem provedor no servidor: explica o que falta e leva às configurações', async ({
  page,
  request,
}) => {
  await configure(request, false);
  await ask(page, 'Terraform módulos reutilizáveis');
  await expect(page.getByRole('button', { name: /Gerar trilha sobre/ })).toHaveCount(0);
  await page.getByRole('link', { name: /escolha um modelo em Configurações/ }).click();
  await expect(page).toHaveURL(/\/config$/);
  expect(calls).toHaveLength(0);
});

test('servidor sem provedor e modelo no navegador: gera a trilha direto do navegador', async ({
  page,
  request,
}) => {
  await configure(request, false);
  await page.addInitScript((port) => {
    const llm = {
      provider: 'custom',
      baseUrl: `http://127.0.0.1:${port}/v1`,
      model: 'modelo-falso',
      apiKey: '',
    };
    localStorage.setItem(
      'ael-settings',
      JSON.stringify({ state: { llm, engine: 'api', cliModels: {} }, version: 1 }),
    );
  }, PORT);
  await ask(page, 'Terraform módulos reutilizáveis');
  await page.getByRole('button', { name: /Gerar trilha sobre/ }).click();
  await expect(page).toHaveURL(/aprender\/medir/, { timeout: 30_000 });
  // antes do escopo, a tela pode ter listado os modelos do provedor
  expect(calls.slice(calls.indexOf('scope'))).toEqual(['scope', 'gen', 'audit']);
});

test('assinatura: escolher o Claude Code nas configurações e gerar sem API', async ({
  page,
  request,
}) => {
  await configure(request, false);
  await page.goto('/config');
  await page.getByRole('radio', { name: /Claude Code/ }).click();
  await expect(page.getByText(/Motor ativo: Claude Code/).first()).toBeVisible();

  await ask(page, 'Terraform módulos reutilizáveis');
  await page.getByRole('button', { name: /Gerar trilha sobre/ }).click();
  await expect(page).toHaveURL(/aprender\/medir/, { timeout: 30_000 });
  expect(calls).toHaveLength(0); // o provedor HTTP falso não foi tocado: tudo passou pelo CLI
});
