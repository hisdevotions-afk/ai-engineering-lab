# AI Engineering Lab

Aprenda AI Engineering em português, de forma didática e visual.

Um **agente de aprendizagem** guia você por laboratórios interativos de embeddings, busca vetorial, chunking, RAG e agentes. O foco é o seu **raciocínio**, não pontos: não há XP nem badges.

## Como o agente ensina

1. **Medir:** diagnóstico adaptativo. Cada resposta vem com a sua confiança (1–5). Um acerto com baixa confiança vale como conhecimento _frágil_, não como domínio. Errou? O diagnóstico desce para os pré-requisitos.
2. **Planejar:** a trilha contém só o que falta (pré-requisitos do objetivo menos o que você já domina), em ordem, com a justificativa de cada passo. Você aceita o plano. Se uma verificação revelar uma lacuna nova, o plano é recalculado.
3. **Ensinar:** cada lição começa com uma **previsão** sua, depois vem a explicação (com um ângulo alternativo se você errar) e uma **verificação**. Você só avança depois de passar nela. Alguns passos pedem para você agir num laboratório.
4. **Praticar:** problemas intercalados, sem dizer qual conceito usam, em contextos diferentes. As revisões são agendadas para 1, 3, 7 e 14 dias.
5. **Meu grafo:** as afirmações e o raciocínio que você formulou viram nós ligados aos conceitos. O grafo mostra o que você **construiu**, e persiste entre sessões.

## Como rodar

Precisa de Node.js 20 ou superior.

```bash
npm ci
npm run dev        # http://localhost:5173
```

O núcleo funciona **sem backend e sem chave de API**. Os seus dados ficam só no `localStorage` do navegador; não há telemetria.

### Modo aberto: qualquer tema de engenharia

Para perguntar sobre temas fora do currículo (por exemplo, MCP), rode o app com o servidor local e configure um provedor de LLM em **Configurações → Modo aberto**:

```bash
npm run build && npm start   # http://localhost:4173, só em 127.0.0.1
```

O servidor gera uma trilha (escopo → conteúdo → revisão automática), valida e entrega ao mesmo motor Medir → Planejar → Ensinar. O conteúdo vem marcado como **gerado por IA, não revisado**, com as ressalvas da revisão. A chave fica em `data/config.json` (permissão 0600) e nunca volta para a tela. Se você tem **Claude Pro/Max** ou **ChatGPT Plus/Pro**, pode usar a assinatura em vez de API paga por uso: instale e faça login no Claude Code (`claude auth login`) ou no Codex CLI (`codex login`) e escolha-o em Configurações. O app só chama o CLI; ele nunca vê o token da sua conta. Detalhes e decisões: [`docs/MODO-ABERTO.md`](docs/MODO-ABERTO.md).

### LLM opcional

Em **/config** você escolhe o modelo, sem amarra a nenhuma empresa:

- **Modelos abertos locais**: Ollama ou LM Studio (sem chave, nada sai da sua máquina).
- **Qualquer endpoint compatível com a API da OpenAI**: vLLM, llama.cpp, Groq, Together, Mistral, DeepSeek… (você informa URL, modelo e, se precisar, a chave).
- **APIs de empresas**: OpenRouter, OpenAI, Anthropic, com a sua própria chave.

Com um LLM, respostas livres passam a ser avaliadas pelo modelo; sem ele, a avaliação usa uma rubrica determinística (aproximada, e o app avisa). A chave fica só no seu navegador e vai apenas ao provedor escolhido. O app roda só no navegador, então não há login de conta/assinatura (ex.: planos de chat): o acesso é por chave de API ou servidor local.

Em **/config** também dá para baixar e restaurar uma cópia dos seus dados (a chave de LLM não entra no arquivo).

## Scripts

| Comando             | O que faz                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `npm run dev`       | servidor de desenvolvimento                                                                 |
| `npm run build`     | typecheck + build de produção (app e servidor local)                                        |
| `npm start`         | servidor local com o app e a API do modo aberto (porta `AEL_PORT`, dados em `AEL_DATA_DIR`) |
| `npm run lint`      | ESLint                                                                                      |
| `npm run typecheck` | `tsc --noEmit`                                                                              |
| `npm test`          | testes unitários (Vitest)                                                                   |
| `npm run e2e`       | testes ponta a ponta (Playwright; rode `npx playwright install chromium` na primeira vez)   |

## Estrutura

```
src/engine/    motor pedagógico (TS puro, sem React): measure, mastery, plan, teach, practice, evaluate, knowledge
src/content/   currículo em PT-BR (11 conceitos)
src/llm/       adapter opcional de LLM e tela /config
src/store/     estado do aluno e configurações (Zustand, persistido e versionado)
src/features/  telas do agente
src/labs/      laboratórios interativos
src/ui/        design system
e2e/           testes Playwright
```

A arquitetura completa e as regras do motor estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Contribuir

Veja [CONTRIBUTING.md](CONTRIBUTING.md), inclusive o passo a passo para **adicionar um conceito**.

## Licença

MIT. A estrutura pedagógica é inspirada no LearnHarness (AGPL) e a ideia dos labs visuais, no LearnRAG; nenhum código foi copiado.
