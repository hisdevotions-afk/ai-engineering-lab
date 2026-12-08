import { expect, test, type Page } from '@playwright/test';

/** Responde o item atual escolhendo a alternativa pelo texto (as alternativas são embaralhadas). */
async function choose(page: Page, text: string | RegExp) {
  await page.getByRole('radio', { name: text }).check();
}
async function confidence(page: Page, n: number) {
  await page.getByRole('radio', { name: new RegExp(`^${n}% ·`) }).check();
}

test('diagnóstico → plano → lição (previsão + verificação) → prática com lab → grafo persiste', async ({
  page,
}) => {
  await page.goto('/');

  // objetivo: Embeddings (pré-requisito: Tokens e contexto)
  await page.getByRole('button', { name: /Quero aprender: Embeddings/ }).click();
  await expect(page).toHaveURL(/aprender\/medir/);

  // diagnóstico: erra de propósito (alternativas erradas conhecidas) com confiança média
  const wrongs =
    /O provedor aplica uma sobretaxa|Funciona: só a entrada conta|O texto visível foi truncado/;
  for (let i = 0; i < 4 && /aprender\/medir/.test(page.url()); i++) {
    await page.getByRole('radio', { name: wrongs }).check();
    await confidence(page, 50);
    await page.getByRole('button', { name: 'Responder', exact: true }).click();
    await page.getByRole('button', { name: /Próxima pergunta|Ver meu plano/ }).click();
  }
  await expect(page).toHaveURL(/aprender\/plano/);
  await expect(page.getByRole('heading', { name: /Seu plano para “Embeddings”/ })).toBeVisible();
  await expect(page.getByText('Tokens e janela de contexto').first()).toBeVisible();

  // aceitar o plano
  await page.getByRole('button', { name: /Aceitar plano e começar/ }).click();
  await expect(page).toHaveURL(/aprender\/licao\/tokens-e-contexto/);

  // lição 1: previsão obrigatória antes de qualquer coisa
  await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCount(0);
  await page.getByRole('button', { name: /A API recusa ou limita a saída/ }).click();
  await expect(page.getByText('O que acontece de verdade')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click(); // → explain 1
  await page.getByRole('button', { name: 'Continuar' }).click(); // → check 1

  // verificação: errar não avança e volta à explicação por outro ângulo
  await choose(page, /Ele tem poucos parâmetros/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByText('Outro ângulo').first()).toBeVisible();
  await expect(page.getByText(/conjunto fixo de peças/).first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Quase lá')).toBeVisible();
  await expect(page.getByText('Outro ângulo').first()).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await choose(page, /Ele opera sobre subpalavras, não sobre letras/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByText('Muito bem!')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Muito bem!')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Verificar' })).toHaveCount(0);

  // passos 2 e 3: cada explicação termina numa verificação aplicada
  await page.getByRole('button', { name: 'Continuar' }).click(); // → explain 2
  await page.getByRole('button', { name: 'Continuar' }).click(); // → check 2
  await choose(page, /Não cabe: o documento tem ≈ 10\.000 tokens/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByText('Muito bem!')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click(); // → explain 3
  await page.getByRole('button', { name: 'Continuar' }).click(); // → check 3
  await choose(page, /≈ 105\.000/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByText('Muito bem!')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  const budgetLab = page.getByTestId('lab-host');
  await expect(page.getByText(/Ainda estoura/)).toBeVisible();
  await budgetLab.getByText('Janela', { exact: true }).click();
  await expect(page.getByText(/o corte levou as exigências/)).toBeVisible();
  await budgetLab.getByRole('checkbox', { name: /Fixar as restrições/ }).check();
  await expect(page.getByText('Tarefa cumprida!')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: /Lição concluída: Tokens/ })).toBeVisible();

  // lição 2 (Embeddings), que inclui um passo de lab
  await page.getByRole('link', { name: /Próxima lição: Embeddings/ }).click();
  await page.getByRole('button', { name: /Cerca de 60 GB/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click(); // → explain
  await page.getByRole('button', { name: 'Continuar' }).click(); // → lab
  // passo lab: dirige o lab real pelo textbox
  const lab = page.getByTestId('lab-host');
  await lab.getByRole('textbox').first().fill('Como faço para trocar minha senha?');
  await expect(page.getByText('Tarefa cumprida!')).toBeVisible();
  await page.getByRole('button', { name: 'Continuar' }).click(); // → check 1
  for (let attempt = 0; attempt < 2; attempt++) {
    await choose(page, /Continua funcionando igual/);
    await page.getByRole('button', { name: 'Verificar' }).click();
    await expect(page.getByText('Quase lá')).toBeVisible();
  }
  const recover = page.getByRole('link', { name: /Praticar Tokens e janela de contexto/ });
  await expect(recover).toHaveAttribute('href', '/aprender/praticar?conceito=tokens-e-contexto');
  await choose(page, /Fica incorreta/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click(); // → explain 2
  await page.getByRole('button', { name: 'Continuar' }).click(); // → check 2
  await choose(page, /Só os primeiros ≈ 512 tokens entram no vetor/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click(); // → explain 3
  await page.getByRole('button', { name: 'Continuar' }).click(); // → check 3
  await choose(page, /Quantização para int8/);
  await page.getByRole('button', { name: 'Verificar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: /Lição concluída: Embeddings/ })).toBeVisible();

  // prática do conceito, com o lab
  await page.getByRole('link', { name: 'Praticar este conceito' }).click();
  await page.getByRole('button', { name: 'Começar prática' }).click();
  let checkedLabResume = false;
  let checkedAnswerResume = false;
  for (let i = 0; i < 6; i++) {
    if (await page.getByText('Rodada concluída').count()) break;
    const labHost = page.getByTestId('lab-host');
    if (await labHost.count()) {
      await labHost.getByRole('textbox').fill('Consulta fora do cenário');
      await expect(page.getByText('Tarefa cumprida!')).toHaveCount(0);
      await labHost
        .getByRole('combobox', { name: 'Frase pronta' })
        .selectOption('Meu programa deu erro e não compila');
      await expect(page.getByText(/O trecho certo está no topo/)).toBeVisible();
      await expect(page.getByText('Solução comentada')).toHaveCount(0);
      await labHost.getByText('Real (MiniLM)', { exact: true }).click();
      await expect(page.getByText(/o MiniLM recupera três trechos de programação/)).toBeVisible();
    } else if ((await page.getByRole('textbox', { name: 'Sua resposta' }).count()) === 0) {
      await page.locator('fieldset').first().getByRole('radio').first().check();
      await confidence(page, 90);
      await page.getByRole('button', { name: 'Responder' }).click();
    } else {
      await page
        .getByRole('textbox', { name: 'Sua resposta' })
        .fill('vetor com significado próximo');
      await confidence(page, 90);
      await page.getByRole('button', { name: 'Responder' }).click();
    }
    await expect(page.getByText(/Este problema usava/)).toBeVisible();
    const labItem = (await labHost.count()) > 0;
    if (labItem ? !checkedLabResume : !checkedAnswerResume) {
      const feedback = labItem ? 'Tarefa cumprida!' : /Muito bem!|Quase lá/;
      await expect(page.getByText(feedback)).toBeVisible();
      await page.reload();
      await expect(page.getByText(feedback)).toBeVisible();
      if (labItem) {
        await expect(page.getByText('Solução comentada')).toBeVisible();
        checkedLabResume = true;
      } else checkedAnswerResume = true;
    }
    await page.getByRole('button', { name: /Próximo problema|Concluir rodada/ }).click();
  }
  expect(checkedLabResume).toBe(true);
  expect(checkedAnswerResume).toBe(true);
  await expect(page.getByText('Rodada concluída')).toBeVisible();

  // grafo: nós novos, e persistem depois de recarregar
  await page.goto('/meu-grafo');
  const claims = page.getByTestId('claims').getByRole('listitem');
  await expect(claims.first()).toBeVisible();
  const before = await claims.count();
  expect(before).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByTestId('claims').getByRole('listitem')).toHaveCount(before);
  await expect(page.getByText(/revisar em/).first()).toBeVisible();
});
