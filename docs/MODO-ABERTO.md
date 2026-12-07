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

## Conta ChatGPT e CLIs locais

- **LearnHarness:** em Settings → Providers, ChatGPT, GitHub Copilot e Grok têm conexões separadas das chaves de API. ChatGPT abre o navegador, pede consentimento para usar o plano e indica se o trabalho em segundo plano entra na cota. Copilot e Grok usam código de dispositivo. Claude Code aparece como CLI externo. [Guia do LearnHarness](https://github.com/amosblomqvist/learnharness/blob/main/docs/getting-started.md)
- **AI Engineering Lab:** instale o Codex oficial e execute `codex login` para escolher uma conta ChatGPT. O Lab lê o estado de `codex login status` e diferencia conta ChatGPT, chave de API, ausência de login e estado desconhecido. Após o login, use **Verificar conta e instalação novamente** e **Testar o motor ativo**. O primeiro confirma a forma de login e o segundo verifica se o modelo escolhido atende a solicitação. Cotas e elegibilidade dependem do provedor.
- **Envio:** a ponte inicia o CLI instalado em um diretório temporário e fornece o pedido por stdin. O Codex usa o provedor OpenAI integrado, sessão efêmera e sandbox somente leitura. O Lab remove do ambiente as chaves de API e URLs alternativas conhecidas e reconfirma o login antes de cada chamada ao Codex. Se a conta estiver desconectada, a operação falha. A avaliação ainda pode usar a rubrica local, com aviso na tela. O Lab nunca lê o token da conta.
- **Claude Code:** o CLI oficial instalado segue sua própria configuração e cobrança. O Lab não valida o tipo de conta Claude. A API Anthropic com chave continua disponível pelo seletor de API. [Política de autenticação da Anthropic](https://code.claude.com/docs/en/legal-and-compliance)
- **Configuração técnica:** `PUT /api/config` aceita `claude-cli` e `codex-cli` com modelo opcional. `GET /api/status` diferencia instalação e forma de login do Codex. `POST /api/complete` exige que o motor solicitado pelo navegador corresponda ao ativo no servidor. `AEL_CLAUDE_BIN` e `AEL_CODEX_BIN` indicam os executáveis quando eles estão fora do `PATH`.

A opção **Sign in with ChatGPT** dentro do próprio Lab exigiria integração própria com consentimento, armazenamento privado e renovação da sessão. O fluxo local documentado pela OpenAI é a referência para essa extensão. [Guia oficial de integração](https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt)

## Fase 2 (fora do escopo atual)

- **Pesquisa na web**, no desenho do LearnHarness: `POST /api/research` com `web_search` (chave do aluno) e `web_fetch` com bloqueio de IPs não públicos; brief com fontes anexado ao conceito. Disparada quando a auditoria ou o próprio modelo marcam dúvida.
- Respostas livres corrigidas por LLM contra resposta comprometida; prática gerativa; escada de dicas R0–R5; extração de proposições para o grafo; reescrita do plano durante a lição.

## Testes

- Unitários: validador (cada regra), embaralhamento, pipeline com LLM falso (aprovado, reparo, recusa de escopo, saída inválida, erro de auditoria), API (rotas, segurança de Host/Origin, chave nunca devolvida, persistência).
- Integração: servidor real em porta efêmera com um provedor falso compatível com OpenAI.
- e2e: Playwright contra o servidor real e um provedor falso: tema novo → trilha gerada → diagnóstico → plano → lição.
