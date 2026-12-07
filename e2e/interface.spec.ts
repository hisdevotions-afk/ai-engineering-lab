// Testes de uso e acessibilidade da interface: seletor de modelo, teclado, estados vazios e celular.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const resetEngine = (request: APIRequestContext) =>
  request.put('/api/config', { data: { provider: 'none', baseUrl: '', model: '', apiKey: '' } });

test.beforeEach(async ({ request }) => void (await resetEngine(request)));

const trigger = (page: Page) => page.getByRole('button', { name: /^Modelo: .*Trocar/ });

test.describe('seletor de modelo no composer', () => {
  test('clicar abre um menu (não navega) e Esc fecha devolvendo o foco', async ({ page }) => {
    await page.goto('/');
    await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false');
    await trigger(page).click();
    await expect(page).toHaveURL(/localhost:4173\/$/);
    await expect(page.getByRole('menu', { name: /Escolher o motor/ })).toBeVisible();
    await expect(page.getByRole('menuitemradio')).toHaveCount(4);
    await expect(page.getByRole('menuitemradio', { name: /Rubrica local/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(trigger(page)).toBeFocused();
  });

  test('setas percorrem as opções e clique fora fecha', async ({ page }) => {
    await page.goto('/');
    await trigger(page).focus();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: /Rubrica local/ })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: /API com chave/ })).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('menuitem', { name: /Provedores, chaves/ })).toBeFocused();
    await page.mouse.click(5, 5);
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('opção indisponível explica o motivo e não troca', async ({ page }) => {
    await page.goto('/');
    await trigger(page).click();
    const api = page.getByRole('menuitemradio', { name: /API com chave/ });
    await expect(api).toHaveAttribute('aria-disabled', 'true');
    await api.click({ force: true }); // aria-disabled: o clique é permitido e explica
    await expect(page.getByRole('menu').getByRole('status')).toContainText(
      /Configure um provedor de API/,
    );
    await expect(trigger(page)).toContainText('Rubrica local');
  });

  test('escolher o Claude Code muda o rótulo, grava no servidor e sobrevive ao recarregar', async ({
    page,
    request,
  }) => {
    await page.goto('/');
    await trigger(page).click();
    await page.getByRole('menuitemradio', { name: /Claude Code/ }).click();
    await expect(trigger(page)).toContainText('Claude Code');
    await page.keyboard.press('Escape');
    expect((await (await request.get('/api/status')).json()).llm.provider).toBe('claude-cli');
    await page.reload();
    await expect(trigger(page)).toContainText('Claude Code');
    // a barra lateral reflete o mesmo motor
    await expect(page.getByText(/Modelo: Claude Code/)).toBeVisible();
    // voltar para a rubrica também grava no servidor
    await trigger(page).click();
    await page.getByRole('menuitemradio', { name: /Rubrica local/ }).click();
    await expect(trigger(page)).toContainText('Rubrica local');
    expect((await (await request.get('/api/status')).json()).llm.provider).toBe('none');
  });

  test('o link do rodapé do menu leva às configurações', async ({ page }) => {
    await page.goto('/');
    await trigger(page).click();
    await page.getByRole('menuitem', { name: /Provedores, chaves/ }).click();
    await expect(page).toHaveURL(/\/config$/);
  });
});

test.describe('configurações', () => {
  test('motores como rádios nativos, com motivo quando desabilitados', async ({ page }) => {
    await page.goto('/config');
    await expect(page.getByRole('radio', { name: /Rubrica local/ })).toBeChecked();
    const api = page.getByRole('radio', { name: /API com chave/ });
    await expect(api).toBeDisabled();
    await expect(page.getByText('Nenhuma chave de API configurada ainda.')).toBeVisible();
    await page.getByRole('radio', { name: /Codex CLI/ }).click();
    await expect(page.getByRole('radio', { name: /Codex CLI/ })).toBeChecked();
    await expect(page.getByText(/Motor ativo: Codex/).first()).toBeVisible();
    await page.getByRole('radio', { name: /Rubrica local/ }).click();
    await expect(page.getByText(/Motor ativo: Rubrica local/)).toBeVisible();
  });
  test('"Testar" só habilita com motor e usa o servidor para assinatura', async ({ page }) => {
    await page.goto('/config');
    await expect(page.getByRole('button', { name: /Testar conexão/ })).toBeDisabled();
    await expect(page.getByText(/não há conexão para testar/)).toBeVisible();
    await page.getByRole('radio', { name: /Claude Code/ }).click();
    await expect(page.getByText(/Motor ativo: Claude Code/).first()).toBeVisible();
    await page.getByRole('button', { name: /Testar conexão/ }).click();
    await expect(page.getByText(/Conexão funcionou/)).toBeVisible();
  });
});

test.describe('teclado e estados', () => {
  test('grupo Modo: setas trocam a opção e só a ativa é parada de Tab', async ({ page }) => {
    await page.goto('/');
    const ensinar = page.getByRole('radio', { name: 'Ensinar' });
    const praticar = page.getByRole('radio', { name: 'Praticar' });
    await expect(praticar).toHaveAttribute('tabindex', '-1');
    await ensinar.focus();
    await page.keyboard.press('ArrowRight');
    await expect(praticar).toBeFocused();
    await expect(praticar).toHaveAttribute('aria-checked', 'true');
    await expect(ensinar).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('ArrowLeft');
    await expect(ensinar).toHaveAttribute('aria-checked', 'true');
  });

  test('404 tem caminho de volta', async ({ page }) => {
    await page.goto('/nada-aqui');
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
    await page.getByRole('link', { name: 'Voltar ao início' }).click();
    await expect(page).toHaveURL(/localhost:4173\/$/);
  });

  test('praticar um conceito nunca estudado explica e leva à lição (antes não fazia nada)', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (localStorage.getItem('ael-learner')) return;
      const now = Date.now();
      localStorage.setItem(
        'ael-learner',
        JSON.stringify({
          version: 1,
          state: {
            sessionId: 's',
            mastery: {
              'tokens-e-contexto': {
                conceptId: 'tokens-e-contexto',
                pKnown: 0.8,
                attempts: 2,
                lastSeen: now,
                nextReview: now,
              },
            },
            lessons: {},
            completed: [],
            seenPractice: [],
            practiceSet: [],
            practiceIndex: 0,
            graph: { nodes: [], edges: [] },
          },
        }),
      );
    });
    await page.goto('/aprender/praticar?conceito=chunking');
    await expect(
      page.getByRole('heading', { name: /Você ainda não estudou “Chunking”/ }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Estudar a lição' }).click();
    await expect(page).toHaveURL(/aprender\/licao\/chunking/);
    // conceito estudado continua praticável
    await page.goto('/aprender/praticar?conceito=tokens-e-contexto');
    await expect(page.getByRole('button', { name: /Começar prática/ })).toBeVisible();
  });

  test('escolher de novo o mesmo objetivo retoma o diagnóstico em vez de reiniciar', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Quero aprender: Embeddings/ }).click();
    await expect(page).toHaveURL(/aprender\/medir/);
    await page.getByRole('radio').first().check();
    await page.getByRole('radio', { name: /^50% ·/ }).check();
    await page.getByRole('button', { name: 'Responder', exact: true }).click();
    await page.getByRole('button', { name: /Próxima pergunta|Ver meu plano/ }).click();
    const before = await page.evaluate(() =>
      JSON.stringify(JSON.parse(localStorage.getItem('ael-learner')!).state.measure),
    );
    await page.getByRole('link', { name: 'Novo objetivo' }).click();
    await page.getByRole('button', { name: /Quero aprender: Embeddings/ }).click();
    await expect(page).toHaveURL(/aprender\/medir/);
    const after = await page.evaluate(() =>
      JSON.stringify(JSON.parse(localStorage.getItem('ael-learner')!).state.measure),
    );
    expect(after).toBe(before);
  });
});

test.describe('celular (390px)', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const path of ['/', '/config', '/meu-grafo', '/aprender/plano', '/aprender/praticar']) {
    test(`sem rolagem horizontal em ${path}`, async ({ page }) => {
      await page.goto(path);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(over).toBeLessThanOrEqual(0);
    });
  }
  test('o seletor de modelo existe no celular e o menu cabe na tela', async ({ page }) => {
    await page.goto('/');
    await expect(trigger(page)).toBeVisible();
    await trigger(page).click();
    const box = await page.getByRole('menu').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });
});

test.describe('seletor de modelo (dentro do menu)', () => {
  const openMenu = async (page: Page) => {
    await page.goto('/');
    await trigger(page).click();
  };

  test('rubrica não mostra seção de modelo', async ({ page }) => {
    await openMenu(page);
    await expect(page.getByText('Modelo', { exact: true })).toHaveCount(0);
  });

  test('Claude Code: o menu fica aberto, lista os aliases e trocar grava no servidor', async ({
    page,
    request,
  }) => {
    await openMenu(page);
    await page.getByRole('menuitemradio', { name: /Claude Code/ }).click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('menuitemradio', { name: 'sonnet' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByRole('menuitemradio', { name: 'Padrão da conta' })).toBeVisible();
    await page.getByRole('menuitemradio', { name: 'opus' }).click();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(trigger(page)).toContainText('Claude Code · opus');
    expect((await (await request.get('/api/status')).json()).llm).toMatchObject({
      provider: 'claude-cli',
      model: 'opus',
    });
    await page.reload();
    await expect(trigger(page)).toContainText('Claude Code · opus');
    await expect(page.getByText('Modelo: Claude Code · opus')).toBeVisible();
  });

  test('Codex: "Outro modelo…" aceita um nome digitado e Esc cancela só o campo', async ({
    page,
    request,
  }) => {
    await openMenu(page);
    await page.getByRole('menuitemradio', { name: /Codex CLI/ }).click();
    await page.getByRole('menuitem', { name: 'Outro modelo…' }).click();
    const input = page.getByRole('textbox', { name: 'Nome do modelo' });
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(input).toHaveCount(0);
    await expect(page.getByRole('menu')).toBeVisible();
    await page.getByRole('menuitem', { name: 'Outro modelo…' }).click();
    await page.getByRole('textbox', { name: 'Nome do modelo' }).fill('gpt-5');
    await page.keyboard.press('Enter');
    await expect(trigger(page)).toContainText('Codex · gpt-5');
    expect((await (await request.get('/api/status')).json()).llm).toMatchObject({
      provider: 'codex-cli',
      model: 'gpt-5',
    });
  });

  test('modelo inválido é recusado pelo servidor e o menu mostra o motivo', async ({ page }) => {
    await openMenu(page);
    await page.getByRole('menuitemradio', { name: /Claude Code/ }).click();
    await page.getByRole('menuitem', { name: 'Outro modelo…' }).click();
    await page
      .getByRole('textbox', { name: 'Nome do modelo' })
      .fill('--dangerously-skip-permissions');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu').getByRole('status')).toContainText(/inválido/);
    await expect(trigger(page)).toContainText('Claude Code · sonnet');
  });

  test('API: lista o catálogo do servidor local e troca o modelo', async ({ page, request }) => {
    // provedor falso com /models (Ollama-like); a chave nunca é necessária aqui
    const { createServer } = await import('node:http');
    const srv = createServer((req, res) => {
      res.writeHead(200, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
      });
      res.end(
        JSON.stringify(
          req.url?.endsWith('/models') ? { data: [{ id: 'llama3.1' }, { id: 'qwen3' }] } : {},
        ),
      );
    });
    await new Promise<void>((r) => srv.listen(4598, '127.0.0.1', r));
    try {
      await page.addInitScript(() => {
        localStorage.setItem(
          'ael-settings',
          JSON.stringify({
            version: 1,
            state: {
              llm: {
                provider: 'ollama',
                baseUrl: 'http://127.0.0.1:4598/v1',
                model: 'llama3.1',
                apiKey: '',
              },
              engine: 'api',
              cliModels: { 'claude-cli': 'sonnet', 'codex-cli': '' },
            },
          }),
        );
      });
      await request.put('/api/config', {
        data: {
          provider: 'ollama',
          baseUrl: 'http://127.0.0.1:4598/v1',
          model: 'llama3.1',
          apiKey: '',
        },
      });
      await openMenu(page);
      await expect(page.getByRole('menuitemradio', { name: 'qwen3' })).toBeVisible();
      await page.getByRole('menuitemradio', { name: 'qwen3' }).click();
      await expect(trigger(page)).toContainText('qwen3');
      expect((await (await request.get('/api/status')).json()).llm).toMatchObject({
        provider: 'ollama',
        model: 'qwen3',
      });
    } finally {
      await new Promise((r) => srv.close(r));
    }
  });

  test('no celular o menu com modelos cabe na tela e rola', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await openMenu(page);
    await page.getByRole('menuitemradio', { name: /Claude Code/ }).click();
    const box = await page.getByRole('menu').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y).toBeGreaterThanOrEqual(0);
  });
});
