import {
  choice,
  concept,
  free,
  labTask,
  practiceChoice,
  practiceFree,
  practiceLab,
} from '../helpers';

const labCusto = labTask(
  'context-budget',
  'Um agente de suporte conversa por 20 turnos com 3 trechos recuperados em cada chamada. Reduza o histórico reenviado ao longo da conversa para no máximo 50% do que custaria reenviar tudo, sem estourar a janela de 8.000 tokens e sem perder as restrições do usuário.',
  (s) => {
    if (s.strategy === 'full')
      return {
        ok: false,
        hint: 'Reenviar tudo é o custo cheio. Qual estratégia envia menos histórico?',
      };
    if (s.fits !== true)
      return {
        ok: false,
        hint: 'Ainda estoura a janela: confira a soma da entrada com a saída reservada.',
      };
    if (s.constraintsKept !== true)
      return {
        ok: false,
        hint: 'Barato demais: o corte levou as exigências do usuário. Fixe-as no prompt.',
      };
    if (Number(s.costRatio) > 0.5)
      return {
        ok: false,
        hint: 'O histórico reenviado ainda passa de 50% do custo cheio. Veja quantos turnos e trechos você mantém a cada chamada.',
      };
    if (Number(s.turns) < 20 || Number(s.docs) < 3)
      return {
        ok: false,
        hint: 'Vale reduzir o contexto, não a conversa: mantenha 20 turnos e 3 trechos.',
      };
    return { ok: true };
  },
  { window: 8000, maxOut: 1500, turns: 20, docs: 3, strategy: 'full', pinned: false },
  'Janela deslizante ou resumo com restrições fixadas corta o custo acumulado sem perder o que o usuário exigiu.',
);

const rubricDef = {
  criteria: [
    {
      id: 'estavel',
      description:
        'põe o conteúdo estável (instruções) primeiro, para o cache de prefixo funcionar',
      keywords: [
        ['prefixo', 'cache', 'cacheavel', 'cacheado', 'reaproveit', 'reutiliz'],
        ['estavel', 'fix', 'identico', 'igual', 'repet', 'nao muda', 'constante', 'comeco'],
      ],
      weight: 1,
    },
    {
      id: 'variavel',
      description: 'deixa o conteúdo variável (documentos, pergunta) para depois do estável',
      keywords: [
        ['final', 'fim', 'depois', 'ultimo', 'ultima'],
        ['variavel', 'dinamic', 'pergunta', 'usuario', 'trechos', 'documento'],
      ],
      weight: 1,
    },
    {
      id: 'posicao',
      description: 'sabe que o meio do contexto é o ponto fraco e que a posição afeta a qualidade',
      keywords: [
        ['meio', 'pontas', 'extremos', 'posicao', 'lost', 'atencao'],
        ['perde', 'piora', 'ignor', 'esquec', 'menos', 'pior', 'degrad', 'cai'],
      ],
      weight: 1,
    },
  ],
};

const labFixar = labTask(
  'context-budget',
  'Um agente de código acumulou 30 turnos e o histórico completo estoura a janela de 8.000 tokens. Faça caber, mantendo 2 trechos e a saída de 1.000 tokens, sem perder as restrições do usuário.',
  (s) => {
    if (s.fits !== true)
      return {
        ok: false,
        hint: 'Ainda estoura. Troque o histórico completo por uma estratégia que envie menos.',
      };
    if (s.constraintsKept !== true)
      return {
        ok: false,
        hint: 'Cortar ou resumir apagou as exigências do usuário. Fixe-as no prompt.',
      };
    if (Number(s.docs) < 2 || Number(s.maxOut) < 1000)
      return { ok: false, hint: 'Mantenha 2 trechos e pelo menos 1.000 tokens de saída.' };
    return { ok: true };
  },
  { window: 8000, maxOut: 1000, turns: 30, docs: 2, strategy: 'full', pinned: false },
  'Compactar o histórico faz o contexto caber, mas só é seguro se as restrições e o estado ficarem fixados fora do trecho descartado.',
);

export const engenhariaDeContexto = concept({
  id: 'engenharia-de-contexto',
  title: 'Engenharia de contexto',
  summary:
    'Tratar o contexto como orçamento: prefixo estável e prompt caching, janela efetiva, posição da informação, ferramentas sob demanda e compactação.',
  prerequisites: ['tokens-e-contexto'],
  labId: 'context-budget',
  diagnostic: [
    choice(
      'ctx-d1',
      'Seu system prompt de 6 mil tokens é idêntico em toda chamada, e o cache de prefixo ficou em 0% de acerto depois que alguém colocou “Hora atual: …” na primeira linha. Por quê?',
      [
        ['O cache só funciona para prompts de até 1.000 tokens', 'limite de tamanho do cache'],
        'O cache reaproveita um prefixo idêntico; um valor que muda no início invalida tudo que vem depois',
        ['Datas e horas custam mais tokens e desligam o cache', 'timestamp desliga o cache'],
        [
          'O cache é guardado por usuário, e agora cada usuário tem um horário',
          'cache por usuário',
        ],
      ],
      1,
      'O provedor reaproveita o processamento do início do prompt enquanto ele for idêntico. Uma linha variável no topo muda o prefixo inteiro. O variável vai depois do estável.',
    ),
    choice(
      'ctx-d2',
      'A janela anunciada é de 200 mil tokens. No seu conjunto de testes, a acurácia é boa até uns 60 mil e cai de forma consistente acima disso. O que isso mostra?',
      [
        [
          'O modelo está quebrado: deveria usar os 200 mil por igual',
          'janela nominal = janela útil',
        ],
        'A janela efetiva da sua tarefa é menor que a nominal; o orçamento deve ser dimensionado pelo limite medido',
        ['O tokenizador conta errado acima de 60 mil', 'erro de contagem'],
        ['É preciso trocar o modelo de embeddings', 'embeddings explicam a queda'],
      ],
      1,
      'A janela nominal é o que cabe. Quanto da janela o modelo realmente usa bem depende da tarefa, e só a medição na sua tarefa diz onde está o limite útil.',
    ),
    choice(
      'ctx-d3',
      'Um agente expõe 60 ferramentas e os schemas somam 25 mil tokens em toda chamada. A decisão mais sensata é…',
      [
        ['Deixar como está: descrições de ferramenta não pesam no custo', 'schemas são de graça'],
        [
          'Fazer fine-tuning para o modelo “esquecer” as ferramentas',
          'fine-tuning resolve orçamento',
        ],
        'Expor só as ferramentas relevantes para a etapa (ou carregá-las sob demanda) e manter o conjunto fixo no prefixo estável',
        ['Mover os schemas para o fim do prompt', 'o fim do prompt é de graça'],
      ],
      2,
      'Schemas são tokens de entrada em cada chamada e competem com o resto do contexto. Menos ferramentas por etapa reduz custo e confusão, e um conjunto estável preserva o cache.',
    ),
    free(
      'ctx-d4',
      'Explique como a ordem do conteúdo no prompt afeta o custo e a qualidade da resposta, e como você ordenaria instruções, documentos e a pergunta.',
      rubricDef,
    ),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Seu prompt tem 6 mil tokens de instruções idênticas mais uma pergunta curta que muda a cada chamada, e você paga a entrada cheia toda vez. O que o provedor poderia fazer para baratear, e o que ele exigiria de você?',
      options: [
        { id: 'a', text: 'Nada: cada chamada é independente e reprocessa tudo' },
        {
          id: 'b',
          text: 'Reaproveitar o processamento do começo idêntico, se o prefixo for idêntico',
        },
        { id: 'c', text: 'Guardar a resposta inteira e devolvê-la quando a pergunta for parecida' },
      ],
      reveal:
        'É o prompt caching: o provedor guarda o estado interno do prefixo já processado e o reutiliza quando o começo do próximo prompt é idêntico. A exigência é a ordem do conteúdo, que é o assunto desta lição.',
    },
    {
      kind: 'explain',
      markdown:
        'No **prompt caching**, o provedor guarda o estado interno (o *KV cache*) do prefixo já processado. Se a chamada seguinte começar com o **mesmo prefixo, token a token**, esse trecho é lido do cache a uma fração do preço e com menos latência. O cache tem validade curta e um tamanho mínimo.\n\nA regra decorrente é uma só: o cache vale **até o primeiro token que difere**. Tudo que vem depois dessa mudança é recalculado. Por isso o conteúdo **estável** (instruções, schemas de ferramentas, documentos fixos) vai primeiro, e o **variável** (histórico recente, resultados, a pergunta) vai por último.',
      altMarkdown:
        'Pense em um trem em que cada vagão só é reaproveitado se todos os anteriores forem iguais aos da viagem passada. Trocar um vagão no meio obriga a remontar todos os que vêm depois. Colocar o que muda no começo do prompt é trocar o primeiro vagão: nada é reaproveitado. O que muda deve ser o último vagão.',
    },
    {
      kind: 'check',
      item: choice(
        'ctx-c1',
        'Alguém edita uma frase no meio do system prompt de 6 mil tokens, mais ou menos no token 3.000. Em um cache de prefixo, o que continua sendo aproveitado?',
        [
          ['Tudo: o resto do texto continua igual', 'só o conteúdo mudado é recalculado'],
          ['Nada: qualquer edição invalida o prompt inteiro', 'qualquer mudança zera o cache'],
          'Só o começo, até a frase editada; dali em diante tudo é recalculado',
          ['Só o final, depois da frase editada', 'o cache vale para o que vem depois da mudança'],
        ],
        2,
        'O cache vale até o primeiro token diferente. O que veio antes da edição segue igual; a partir dela, o estado interno muda e precisa ser recalculado.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'Caber na janela não é o mesmo que ser **bem usado**. A janela **efetiva** costuma ser menor que a nominal, e o modelo tende a aproveitar melhor o que está no **começo** e no **fim** do contexto do que o que fica no **meio** (o efeito *lost in the middle*). Trechos irrelevantes ainda atrapalham, porque competem pela atenção.\n\nDaí três hábitos: trazer **menos e melhores** trechos (recuperar, reordenar por relevância, cortar), colocar o essencial nas **pontas** e a pergunta por último, e **medir na sua tarefa** onde a qualidade começa a cair em vez de confiar no número anunciado.',
      altMarkdown:
        'Imagine ler uma lista de 30 itens e responder de memória: você lembra bem dos primeiros e dos últimos, e o miolo se perde. O modelo tem um viés parecido. Mais itens na lista não ajudam se o item decisivo cai no miolo; uma lista curta, com o decisivo nas pontas, funciona melhor.',
    },
    {
      kind: 'check',
      item: choice(
        'ctx-c2',
        'Você subiu de 5 para 30 trechos recuperados no RAG. O recall da busca melhorou, mas a acurácia das respostas caiu. Qual é a melhor ação?',
        [
          [
            'Subir para 100 trechos: se o recall melhorou, mais é melhor',
            'mais contexto sempre ajuda',
          ],
          ['Trocar o modelo de embeddings, que claramente falhou', 'embeddings explicam a queda'],
          'Reordenar por relevância e cortar para poucos trechos, com os melhores nas pontas, e comparar a acurácia por tamanho de contexto',
          ['Aumentar o max_tokens para o modelo ler mais', 'max_tokens aumenta a leitura'],
        ],
        2,
        'Recall mede a busca; a acurácia mede o uso do contexto. Com muitos trechos, o decisivo pode cair no meio ou ser diluído. A resposta é reduzir, reordenar e medir.',
      ),
    },
    {
      kind: 'explain',
      markdown:
        'Em um agente, o contexto **cresce sozinho**: cada ferramenta devolve saídas brutas (logs, arquivos, buscas) e o histórico reenviado só aumenta. Gerenciar isso é um ciclo de vida, com quatro alavancas: **limpar** resultados antigos de ferramenta que já cumpriram o papel, **resumir** o histórico (compactação), **guardar fora** (notas, arquivos, índice) e trazer de volta **sob demanda**, e **delegar** investigações longas a um subagente de contexto limpo que devolve só um resumo.\n\nO risco da compactação é perder o que não pode faltar: as **restrições e decisões** do usuário e o **estado atual** (o que mudou, o que falhou, o que está pendente). Saídas brutas antigas são descartáveis; objetivos e restrições, não.',
      altMarkdown:
        'Pense em um bom caderno de campo: você não copia cada conversa inteira, mas anota o que decidiu, o que o cliente exigiu e em que ponto parou, e guarda os anexos grandes numa pasta para abrir quando precisar. Compactar o contexto é escrever esse caderno. O que se perde numa compactação ruim é justamente a exigência do cliente.',
    },
    {
      kind: 'check',
      item: choice(
        'ctx-c3',
        'Um agente de código vai compactar o histórico de 80 passos. O que NÃO pode ser descartado no resumo?',
        [
          [
            'As saídas brutas de testes antigos, para o caso de precisar delas',
            'manter tudo bruto',
          ],
          'As restrições e decisões do usuário e o estado atual: o que foi alterado, o que falhou e o que está pendente',
          ['Nada além das últimas 2 mil palavras da conversa', 'só a janela mais recente'],
          ['Os agradecimentos e o tom da conversa, que definem o estilo', 'o tom é o que importa'],
        ],
        1,
        'Saídas brutas antigas são reconstituíveis ou descartáveis. As restrições e o estado são o que mantém o agente coerente depois da compactação.',
      ),
    },
    { kind: 'lab', task: labFixar },
  ],
  practice: [
    practiceChoice(
      choice(
        'ctx-p1',
        'Contexto: RAG jurídico com instruções fixas de 2 mil tokens, 12 trechos recuperados e a pergunta do usuário. Qual montagem otimiza cache e qualidade?',
        [
          [
            'Pergunta primeiro, para o modelo já saber o que procurar, e depois tudo o mais',
            'a pergunta vai no topo',
          ],
          [
            'Trechos primeiro, depois as instruções e, por fim, a pergunta',
            'conteúdo variável no começo',
          ],
          'Instruções fixas primeiro, depois os poucos melhores trechos reordenados por relevância (os melhores nas pontas) e a pergunta no fim',
          ['Embaralhar a ordem dos trechos a cada chamada para variar', 'aleatorizar a ordem'],
        ],
        2,
        'As instruções fixas formam o prefixo cacheável. O variável vem depois, e o miolo é o ponto fraco, então poucos trechos bem ordenados e a pergunta no fim.',
      ),
      'RAG jurídico com cache',
      false,
    ),
    practiceFree(
      free(
        'ctx-p2',
        'Contexto: assistente de código em sessão longa, com 50 passos e saídas de teste e leituras de arquivo enchendo a janela. Explique como você manteria o contexto sob controle sem perder o que importa.',
        {
          criteria: [
            {
              id: 'limpar',
              description: 'limpa, resume ou poda resultados e histórico antigos',
              keywords: [
                ['resum', 'compact', 'limpar', 'descart', 'apag', 'trunc', 'pod'],
                ['saida', 'resultado', 'leitura', 'historico', 'antig', 'ferrament', 'log'],
              ],
              weight: 1,
            },
            {
              id: 'preservar',
              description: 'preserva decisões, restrições e o estado atual',
              keywords: [
                ['decis', 'restric', 'objetivo', 'estado', 'requisito', 'pendente', 'erro'],
                ['mant', 'preserv', 'guard', 'reter'],
              ],
              weight: 1,
            },
            {
              id: 'fora',
              description: 'guarda o volumoso fora do contexto e recupera sob demanda',
              keywords: [
                ['externo', 'notas', 'memoria', 'subagente', 'indice', 'banco', 'disco'],
                ['demanda', 'quando precis', 'consult', 'recuper', 'buscar', 'carreg', 'volta'],
              ],
              weight: 1,
            },
          ],
        },
      ),
      'Assistente de código em sessão longa',
      true,
    ),
    practiceLab('ctx-p3', labCusto, 'Agente de suporte em sessão longa', true),
  ],
});
