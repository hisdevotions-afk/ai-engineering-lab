# Modo aberto — temas livres com LLM e servidor local (ADR-002)

Autor: Architect · 2026-12-03 · Estende o ADR-001 (`ARQUITETURA.md`)

Status: **fase 1 implementada** (servidor local, geração com escopo/validação/auditoria, currículo dinâmico, selo e ressalvas na interface). Fase 2 segue pendente.

## Problema

O currículo é fixo: 11 conceitos escritos à mão. Uma pergunta fora deles (por exemplo, MCP) cai em "esse tema ainda não está no currículo", e o LLM só serve para corrigir respostas livres. O produto precisa cobrir Engenharia de IA, software e arquitetura de sistemas com liberdade de perguntas, como o LearnHarness faz.

## O que o LearnHarness faz (engenharia reversa)

Análise do artefato instalado com o khaos (`app.asar` + `resources/server/standalone`) e leitura do código-fonte.

- **Não há currículo.** Há três agentes LLM (prober, teacher, practice) compostos de fragmentos de prompt e de ferramentas (`createProberAgent`, `createTeacherAgent`, `createPracticeAgent`).
- **O LLM gera o conteúdo; o código só valida e protege a estrutura.**
  - Probe: perguntas montadas na hora pela ferramenta `quiz`. A troca de fase depende de uma chamada `probe_done` bem-sucedida.
  - Plano: o LLM escreve um mapa em mermaid via `plan_init`. O servidor valida (ids em slug, sintaxe), persiste e mostra. O aluno aceita.
  - Ensino: cada `quiz` ou `explain` leva `nodeId` e `type` (`predict`/`check`), validados contra o mapa vivo.
  - Qualidade: `explanation` escrita antes de `correctAnswer`, distratores plausíveis, sem assimetria que denuncie a certa.
- **Verificação de fatos (a pergunta do item 2).**
  - Doutrina `shared/15-accuracy.md`: quando o modelo duvida, verifica antes de ensinar. Se não resolve, diz em voz alta que não tem certeza.
  - Ferramenta `research`: dispara um subagente em segundo plano (`subagents/researcher.ts`), com contexto isolado e só duas ferramentas, `web_search` e `web_fetch`. Devolve um brief com fontes (Kept/Dropped/Gaps) como nova mensagem. O professor segue ensinando sem esperar e cita as fontes.
  - Busca por chave do usuário (Tavily, Brave, Exa, Firecrawl ou Ollama). Sem chave, o pesquisador declara a limitação em vez de inventar.
  - `safe-fetch.ts` bloqueia IPs privados, loopback e metadados de nuvem (SSRF), inclusive em redirecionamentos e DNS rebinding.
  - A verificação é decisão do modelo, não etapa obrigatória.
- **Grafo:** extrator LLM → auditor LLM (só liga identidades) → merger determinístico.

## Decisões

1. **Híbrido.** O núcleo verificado (11 conceitos) continua funcionando sem servidor e sem chave. O modo aberto exige servidor local e provedor configurado.
2. **O motor não muda.** `measure`, `plan`, `teach`, `practice` e `mastery` operam sobre `Concept`. O LLM gera `Concept`s que passam por um validador, e o motor roda por cima.
3. **Servidor local**, como o LearnHarness: o app roda na máquina do aluno, guarda a chave em arquivo (modo 0600) e chama o provedor sem CORS. Isso revoga a restrição "sem backend" do ADR-001 apenas para o modo aberto.
4. **Escopo inicial: Medir → Planejar → Ensinar** com itens de escolha. Resposta livre, prática gerativa, dicas e extração de grafo ficam para a fase 2.
5. **Precisão na fase 1:** pass de auditoria por um segundo prompt, lista explícita de incertezas por conceito e selo "gerado por IA" visível. A pesquisa na web fica para a fase 2 (desenho abaixo).

## Arquitetura

```
navegador (SPA)                       servidor local (Node)
  HomePage ──POST /api/open/generate──▶ portão de escopo ─▶ geração ─▶ validação (+1 reparo)
  curriculum dinâmico ◀───conceitos────  ─▶ auditoria (+1 correção) ─▶ embaralha opções ─▶ persiste
  ConfigPage ──PUT /api/config────────▶ data/config.json (0600)      data/open-concepts.json
```

- `server/api.ts`: handler HTTP puro `(req, res)`, testável sem rede.
- `server/main.ts`: serve `dist/` e a API em `127.0.0.1`. Gerado por `vite build --ssr`.
- Em desenvolvimento, um plugin do Vite carrega `server/api.ts` por `ssrLoadModule`, com HMR.
- `src/open/`: código compartilhado e puro: esquema do conteúdo gerado, validador, prompts, pipeline.
- Dados em `AEL_DATA_DIR` (padrão `./data`, ignorado pelo git).

### API

| Método e rota             | Função                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `GET /api/status`         | `{ llm: { configured, provider, model, baseUrl, keySet }, open: { count } }`           |
| `PUT /api/config`         | Salva o provedor. `apiKey` ausente mantém a atual; vazia apaga. Nunca devolve a chave. |
| `GET /api/open/concepts`  | Conceitos gerados e persistidos.                                                       |
| `POST /api/open/generate` | `{ topic }` → `{ ok, goal, concepts, origin }` ou `{ ok:false, code, message }`.       |

Códigos de erro: `invalid_topic`, `out_of_scope`, `not_configured`, `llm_error`, `invalid_output`, `busy`.

### Segurança

- Escuta só em `127.0.0.1`.
- Rejeita `Host` que não seja local e `Origin` de outro site (um site malicioso não pode usar a chave do aluno via `fetch` para o localhost). Exige `content-type: application/json` nos POST/PUT.
- A chave nunca volta em resposta, log ou mensagem de erro (redação já existente em `redactKey`).
- Corpo limitado (64 KiB). Uma geração por vez.
- O tema do aluno é dado, não instrução: vai delimitado no prompt e a saída passa pelo validador.

### Contrato do conteúdo gerado

O LLM devolve JSON em formato enxuto; o servidor valida e converte em `Concept`.

- 1 a 5 conceitos; o último é o objetivo. Pré-requisitos só entre ids do próprio lote ou do núcleo (a lista vai no prompt).
- Cada conceito: 3 a 4 itens de diagnóstico (com `level` 1–3 e pelo menos um de nível ≥ 2), lição `predict` → (`explain`, `check`) × 2–3, e 2 a 3 práticas (ao menos uma em contexto diferente).
- Item de escolha: 3 a 4 opções distintas, `correct` válido, `explanation` obrigatória, e a opção certa não pode ser muito mais longa que as demais.
- O servidor atribui ids (`ia-<slug>` e `-d1`, `-c1`, `-p1`) e embaralha as opções com semente fixa, para eliminar o viés de posição do modelo.
- A DAG do lote, somada ao núcleo, passa por `buildCurriculum` (ciclos e pré-requisitos inexistentes falham).
- `Concept.origin` guarda tema, modelo, data, resultado da auditoria e incertezas.

### Pipeline

1. **Portão de escopo** (chamada curta): Engenharia de IA, software ou arquitetura de sistemas? Fora disso, recusa com motivo.
2. **Geração.** Falha de validação: um reparo, com a lista de erros no prompt.
3. **Auditoria:** segundo prompt revisa afirmações técnicas e devolve ressalvas (`warn`/`error`). Com `error`, uma correção; se persistir, o conteúdo segue marcado com as ressalvas à vista.
4. **Persistência** e retorno.

### Interface

- Home: tema sem correspondência e com provedor configurado → botão "Gerar trilha sobre “X” com IA" (avisa que gasta tokens do provedor). Sem provedor: mensagem explica o que falta e leva às Configurações.
- Conceitos gerados mostram o selo "Gerado por IA · não revisado" e as ressalvas da auditoria, na lição e no plano.
- Configurações: o formulário de provedor também grava no servidor quando ele está disponível.

## Provedores de assinatura (Claude Pro/Max, ChatGPT Plus/Pro)

Para não depender de API paga por uso, o servidor também chama os CLIs oficiais já instalados e logados na máquina do aluno.

- **Como o LearnHarness faz:** o Claude vai pelo Claude Code CLI instalado (o CLI cuida da autenticação e da cobrança); ChatGPT, Copilot e Grok têm login próprio no app desktop. Aqui seguimos o caminho do CLI nos dois casos (Claude Code e Codex CLI). O app **nunca lê nem guarda o token da conta**, e não reaproveita OAuth de terceiros, que não é um uso previsto pelos provedores.
- **Chamada** (`server/cli.ts`): sem shell, em diretório temporário vazio (apagado ao fim), prompt por stdin, modelo validado (sem prefixo de flag), timeout, cancelamento e limite de 4 MiB de saída. Claude Code: sem ferramentas, sem sessão, sem comandos de barra, sem `CLAUDE.md` do projeto. Codex: `exec --ephemeral`, sandbox somente leitura.
- **Sem cobrança por API por engano:** `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `OPENAI_API_KEY` e `CODEX_API_KEY` são removidas do ambiente do CLI. O uso conta nos limites do plano.
- **Configuração:** `PUT /api/config` aceita `provider: "claude-cli" | "codex-cli"` e `model` opcional (sem URL nem chave). `GET /api/status` informa `cli.claude` e `cli.codex` (instalado, versão). `AEL_CLAUDE_BIN` e `AEL_CODEX_BIN` apontam o executável quando ele não está no `PATH`.
- **Um motor só:** o seletor do chat e a tela de Configurações escolhem o mesmo motor (rubrica, API com chave, Claude Code ou Codex) e gravam a escolha no servidor. A avaliação de respostas livres e o laboratório de RAG usam esse motor; o modelo também se escolhe no mesmo menu (aliases do Claude Code, catálogo do Ollama/LM Studio via `GET /models`, sugestões dos provedores de API e "Outro modelo…"), com a escolha gravada no servidor; para os CLIs, a chamada passa por `POST /api/complete` (só aceita quando o motor ativo é um CLI, com Host/Origin locais e limites de tamanho).
- **Limites conhecidos:** é mais lento que a API (a trilha de MCP levou cerca de 3 minutos pelo Claude Code); o CLI pode ter o próprio contexto e instruções do usuário (hooks e memória) fora do nosso controle; não é um sandbox.

## Fase 2 (fora do escopo atual)

- **Pesquisa na web**, no desenho do LearnHarness: `POST /api/research` com `web_search` (chave do aluno) e `web_fetch` com bloqueio de IPs não públicos; brief com fontes anexado ao conceito. Disparada quando a auditoria ou o próprio modelo marcam dúvida.
- Respostas livres corrigidas por LLM contra resposta comprometida; prática gerativa; escada de dicas R0–R5; extração de proposições para o grafo; reescrita do plano durante a lição.

## Testes

- Unitários: validador (cada regra), embaralhamento, pipeline com LLM falso (aprovado, reparo, recusa de escopo, saída inválida, erro de auditoria), API (rotas, segurança de Host/Origin, chave nunca devolvida, persistência).
- Integração: servidor real em porta efêmera com um provedor falso compatível com OpenAI.
- e2e: Playwright contra o servidor real e um provedor falso: tema novo → trilha gerada → diagnóstico → plano → lição.
