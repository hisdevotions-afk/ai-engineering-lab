# Contribuindo

Obrigado por querer ajudar! Todo texto visível ao aluno é em **português do Brasil**; identificadores no código ficam em inglês.

## Ambiente

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run e2e
```

Tudo isso roda no CI e precisa passar no seu PR.

## Regras de arquitetura

- `src/engine/` e `src/labs/core/` não importam React (o ESLint barra).
- `src/labs/*` não importam `src/engine/`. O elo entre os dois é o contrato `LabTask`.
- Nunca coloque chaves ou segredos no repositório. A chave de LLM existe só no `localStorage` do usuário.

## Como adicionar um conceito

1. **Crie o arquivo** `src/content/concepts/<id-do-conceito>.ts` e exporte um `concept({...})` (helpers em `src/content/helpers.ts`).
2. **Preencha o conceito** (o teste de completude exige tudo isto):
   - `id`, `title`, `summary` e `prerequisites` (ids de conceitos que já existem; o grafo não pode ter ciclos);
   - `diagnostic`: **no mínimo 3 itens**. Use `choice(...)` (cada alternativa errada pode carregar a _concepção errada_ que ela revela) e `free(...)` com uma **rubrica**;
   - `lesson`: precisa **começar com `predict`** e ter ao menos um `explain` e um `check`. Se o aluno errar o check, o `explain` volta; escreva um `altMarkdown` com outro ângulo;
   - `practice`: **no mínimo 2 itens**, com ao menos um em contexto diferente da lição (`differentContext: true`);
   - se houver laboratório: defina `labId`, um passo `{ kind: 'lab', task }` na lição e ao menos uma prática com `practiceLab`. O `check` da tarefa recebe o estado que o lab expõe em `onStateChange` e **não pode lançar erro** com estado vazio.
3. **Registre** o conceito na lista de `src/content/index.ts`.
4. **Rode** `npm test`. O teste de `src/content/content.test.ts` valida a DAG (sem ciclo, ids existentes) e a completude.
5. **Revise o texto em voz alta**: está correto? É didático? Evita jargão sem explicar?

### Rubricas

`keywords` é uma lista de **grupos**: o critério é atendido quando a resposta contém ao menos um termo de **cada grupo** (E entre grupos, OU dentro do grupo). A comparação ignora maiúsculas e acentos. Use `misconceptions` para dar feedback específico a erros típicos. Teste com uma resposta boa e uma ruim.

### Boas práticas pedagógicas

- Peça a **previsão** antes de explicar.
- Alternativas erradas devem ser plausíveis e ensinar algo.
- Não use XP, pontos ou badges como motivação central.
- Evite que a alternativa correta tenha sempre a mesma posição; a interface embaralha, mas escreva variações.

## Como adicionar ou editar um laboratório

Cada lab exporta `LabComponent({ task?, onStateChange })` (veja `src/labs/types.ts`), expõe seu estado observável por `onStateChange` e registra o componente em `src/labs/registry.ts`. A lógica numérica vai em `src/labs/core/`, em TS puro e com testes.

## Commits e PRs

Mensagens curtas e descritivas, de preferência no formato `tipo(escopo): resumo`. Abra o PR contra `main` e descreva o que mudou e como você testou.
