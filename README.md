<p align="center">
  <img src="public/icon.png" alt="" width="112">
</p>

<h1 align="center">AI Engineering Lab</h1>

<p align="center">
  <strong>Um agente de aprendizagem para AI Engineering, em português.</strong>
</p>

<p align="center">
  <a href="#como-o-agente-ensina">Como funciona</a> ·
  <a href="#como-rodar">Como rodar</a> ·
  <a href="docs/ARQUITETURA.md">Arquitetura</a> ·
  <a href="docs/MODO-ABERTO.md">Modo aberto</a> ·
  <a href="CONTRIBUTING.md">Contribuir</a>
</p>

<br>

O AI Engineering Lab ensina embeddings, busca vetorial, chunking, RAG e agentes com laboratórios interativos. No lab de embeddings, por exemplo, você digita uma frase e vê quais textos do corpus ficam mais perto dela.

Um agente conduz o estudo. Ele mede o que você já sabe, monta uma trilha só com o que falta e só deixa você avançar depois que você mostra que entendeu. O que conta é o seu raciocínio, e por isso não há XP nem badges. Tudo roda no navegador, sem backend e sem chave de API.

<p align="center">
  <a href="docs/assets/inicio.png"><img src="docs/assets/inicio.png" alt="Tela inicial do AI Engineering Lab"></a>
</p>

## Como o agente ensina

1. **Medir.** O diagnóstico é adaptativo, e cada resposta vem com a sua confiança. Um acerto com confiança baixa conta como conhecimento _frágil_. Se você erra, o diagnóstico desce para os pré-requisitos.
2. **Planejar.** A trilha tem só o que falta: os pré-requisitos do objetivo menos o que você já domina, em ordem e com a justificativa de cada passo. Você aceita o plano. Se uma verificação revela uma lacuna nova, o plano é recalculado.
3. **Ensinar.** Toda lição começa com uma previsão sua. Depois vêm a explicação (com outro ângulo se você errar) e uma verificação, e você só avança depois de passar nela. O feedback fica salvo no passo. Se o mesmo erro se repete, o Lab indica um pré-requisito da trilha para revisar. Alguns passos pedem que você faça algo dentro de um laboratório.
4. **Praticar.** Os problemas vêm intercalados, em contextos diferentes, sem dizer qual conceito usam. As revisões ficam agendadas para 1, 3, 7 e 14 dias. A rodada guarda o resultado enquanto você lê a correção, mesmo se recarregar a página.

<table>
  <tr>
    <td width="50%"><a href="docs/assets/medir.png"><img src="docs/assets/medir.png" alt="Diagnóstico com escala de certeza"></a></td>
    <td width="50%"><a href="docs/assets/plano.png"><img src="docs/assets/plano.png" alt="Plano gerado a partir do diagnóstico"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Medir: cada resposta vem com o quanto você tem certeza</sub></td>
    <td align="center"><sub>Planejar: só os conceitos que faltam, em ordem</sub></td>
  </tr>
  <tr>
    <td width="50%"><a href="docs/assets/licao.png"><img src="docs/assets/licao.png" alt="Lição que começa com uma previsão"></a></td>
    <td width="50%"><a href="docs/assets/lab-embeddings.png"><img src="docs/assets/lab-embeddings.png" alt="Laboratório de embeddings"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Ensinar: primeiro você prevê, depois vê o que acontece</sub></td>
    <td align="center"><sub>Lab de embeddings: sua frase e os 5 vizinhos mais próximos</sub></td>
  </tr>
</table>

## Conhecimento que fica

As afirmações e o raciocínio que você formula viram nós ligados aos conceitos. O **Meu grafo** mostra o que você construiu: as ideias que já domina, as que estão em estudo e as que precisam de reforço, com setas da premissa para o que deriva dela. O grafo fica salvo entre sessões.

<p align="center">
  <a href="docs/assets/grafo.png"><img src="docs/assets/grafo.png" alt="Grafo de conhecimento do aluno"></a>
</p>

## Como rodar

Precisa de Node.js 20.19 ou superior (o CI usa Node 22; veja `.nvmrc`). Ambiente validado: Linux e WSL. No Windows nativo, os testes E2E e a detecção dos CLIs (Claude Code, Codex) não são suportados.

```bash
git clone https://github.com/hisdevotions-afk/ai-engineering-lab.git
cd ai-engineering-lab
npm ci
npm run dev        # http://localhost:5173
```

### Modo aberto: qualquer tema de engenharia

Para estudar temas fora do currículo (MCP, por exemplo), rode o app com o servidor local e configure um provedor de LLM em **Configurações → Modo aberto**:

```bash
npm run build && npm start   # http://localhost:4173, só em 127.0.0.1
```

O servidor gera uma trilha em três etapas (escopo, conteúdo e revisão automática), valida o resultado e entrega ao mesmo motor Medir → Planejar → Ensinar. Esse conteúdo aparece marcado como **gerado por IA, não revisado**, junto com as ressalvas da revisão.

- Chave de API: fica em `data/config.json` (permissão 0600) e nunca volta para a tela.
- Conta ChatGPT pelo Codex: instale o CLI oficial, rode `codex login` e escolha Codex em Configurações. A tela diferencia login de conta, chave de API e ausência de login, e o teste de conexão confere se o modelo responde com a conta conectada. Os limites de uso são do provedor.
- Claude Code: usa a autenticação e a cobrança do próprio CLI instalado.

Detalhes e decisões em [`docs/MODO-ABERTO.md`](docs/MODO-ABERTO.md).

### LLM opcional

Em **/config** você escolhe o modelo, sem depender de nenhuma empresa:

- Modelos abertos locais: Ollama ou LM Studio. Sem chave, e nada sai da sua máquina.
- Qualquer endpoint compatível com a API da OpenAI: vLLM, llama.cpp, Groq, Together, Mistral, DeepSeek. Você informa URL, modelo e, se precisar, a chave.
- APIs comerciais: OpenRouter, OpenAI ou Anthropic, com a sua chave.

Com um LLM configurado, as respostas livres são avaliadas pelo modelo. Sem ele, a avaliação usa uma rubrica determinística, que é aproximada, e o app avisa isso. Para usar o login do Codex, rode o servidor local descrito acima.

## Seus dados

O progresso fica no `localStorage` do navegador, e o app não coleta telemetria. A chave de LLM vai apenas para o provedor que você escolheu: ela fica no `localStorage` do navegador e, no modo aberto, também no servidor local (`data/config.json`).

Em /config você baixa e restaura uma cópia dos seus dados. A chave não entra nesse arquivo.

## Desenvolvimento

| Comando             | O que faz                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------- |
| `npm run dev`       | servidor de desenvolvimento                                                                 |
| `npm run build`     | typecheck + build de produção (app e servidor local)                                        |
| `npm start`         | servidor local com o app e a API do modo aberto (porta `AEL_PORT`, dados em `AEL_DATA_DIR`) |
| `npm run lint`      | ESLint                                                                                      |
| `npm run typecheck` | `tsc --noEmit`                                                                              |
| `npm test`          | testes unitários (Vitest)                                                                   |
| `npm run e2e`       | testes ponta a ponta (Playwright; rode `npx playwright install chromium` na primeira vez)   |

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

A arquitetura e as regras do motor estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md). Para contribuir, veja o [CONTRIBUTING.md](CONTRIBUTING.md), que tem o passo a passo para adicionar um conceito. Falhas de segurança devem ser relatadas em privado, conforme o [SECURITY.md](SECURITY.md).

## Licença

[AGPL-3.0](LICENSE). Você pode usar, estudar, modificar e redistribuir o projeto, inclusive comercialmente. Quem distribuir uma versão modificada, ou oferecê-la como serviço pela rede, precisa publicar o código-fonte sob a mesma licença.

A ideia dos labs visuais veio do LearnRAG, mas nenhum código foi copiado.
