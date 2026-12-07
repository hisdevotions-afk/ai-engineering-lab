import type { Chain, Concept, Proposition } from '@/engine/types';

/**
 * As ideias que cada lição instala e como derivam umas das outras. Cada afirmação é verdadeira,
 * autossuficiente e fala do mundo, nunca do aluno. Cadeias concluem ideias do próprio conceito e
 * podem usar premissas dos pré-requisitos; o currículo valida isso ao montar.
 */
const p = (id: string, name: string, statement: string): Proposition => ({ id, name, statement });
const c = (premises: string[], conclusion: string): Chain => ({ premises, conclusion });

const GRAPH: Record<string, { propositions: Proposition[]; chains: Chain[] }> = {
  'tokens-e-contexto': {
    propositions: [
      p(
        'tok-ids',
        'Tokens',
        'Um LLM processa sequências de ids de tokens de um vocabulário fixo, não letras nem palavras.',
      ),
      p(
        'tok-bpe',
        'Tokenização BPE',
        'O BPE monta o vocabulário fundindo repetidamente os pares de símbolos mais frequentes do corpus de treino; depois do treino, o vocabulário não muda.',
      ),
      p(
        'tok-raro',
        'Texto raro custa mais tokens',
        'Palavras comuns cabem em um token; números longos, código, URLs e palavras raras se dividem em vários.',
      ),
      p(
        'tok-letras',
        'Tarefas por letra são difíceis',
        'Tarefas que dependem de letras, como contar caracteres ou inverter uma palavra, são difíceis para um LLM porque a unidade que ele enxerga é a subpalavra.',
      ),
      p(
        'tok-familia',
        'Tokenizador por família de modelos',
        'Cada família de modelos tem o próprio tokenizador, e a mesma frase gera contagens diferentes entre provedores e entre idiomas.',
      ),
      p(
        'tok-contador',
        'Contagem pelo contador do modelo',
        'Contagens para custo e limite usam o contador do modelo exato; uma estimativa exige margem de segurança.',
      ),
      p(
        'tok-janela',
        'Janela de contexto',
        'A janela de contexto é o teto de tokens por chamada e inclui instruções, histórico, documentos, ferramentas, raciocínio e a saída.',
      ),
      p(
        'tok-reenvio',
        'API sem estado',
        'Numa API sem estado, o histórico inteiro é reenviado e cobrado como entrada a cada turno.',
      ),
      p(
        'tok-quadratico',
        'Custo quadrático da conversa',
        'Se cada turno acrescenta k tokens, a entrada acumulada em N turnos é k·N(N+1)/2: cresce de forma quadrática com a conversa.',
      ),
    ],
    chains: [
      c(['tok-bpe'], 'tok-raro'),
      c(['tok-ids'], 'tok-letras'),
      c(['tok-bpe'], 'tok-familia'),
      c(['tok-familia'], 'tok-contador'),
      c(['tok-reenvio'], 'tok-quadratico'),
    ],
  },
  'engenharia-de-contexto': {
    propositions: [
      p(
        'ctx-cache',
        'Prompt caching',
        'No prompt caching, o provedor reaproveita o processamento de um prefixo idêntico ao de uma chamada anterior e cobra menos por esse trecho.',
      ),
      p(
        'ctx-prefixo',
        'Cache até o primeiro token diferente',
        'O cache cobre só o trecho anterior ao primeiro token que difere; tudo o que vem depois é recalculado.',
      ),
      p(
        'ctx-ordem',
        'Estável primeiro, variável por último',
        'Conteúdo estável (instruções, schemas de ferramentas, documentos fixos) vai no início do prompt e o variável no fim, para o prefixo em cache ser o maior possível.',
      ),
      p(
        'ctx-efetiva',
        'Janela efetiva',
        'A janela que o modelo aproveita bem costuma ser menor que a nominal, e trechos irrelevantes competem pela atenção.',
      ),
      p(
        'ctx-meio',
        'Lost in the middle',
        'Modelos aproveitam melhor o que está no começo e no fim do contexto do que o que fica no meio.',
      ),
      p(
        'ctx-menos',
        'Menos e melhores trechos',
        'Poucos trechos relevantes, com o essencial nas pontas e a pergunta no fim, rendem mais do que encher a janela.',
      ),
      p(
        'ctx-cresce',
        'Contexto de agente cresce',
        'Em um agente, as saídas de ferramentas e o histórico reenviado fazem o contexto crescer a cada passo.',
      ),
      p(
        'ctx-alavancas',
        'Alavancas do contexto',
        'O contexto de um agente se gerencia limpando resultados antigos de ferramentas, resumindo o histórico, guardando fora para trazer sob demanda e delegando investigações a subagentes.',
      ),
      p(
        'ctx-compactar',
        'O que a compactação preserva',
        'Ao compactar, as restrições, as decisões e o estado atual da tarefa precisam ser preservados; saídas brutas antigas são descartáveis.',
      ),
    ],
    chains: [
      c(['ctx-cache'], 'ctx-prefixo'),
      c(['ctx-prefixo'], 'ctx-ordem'),
      c(['ctx-efetiva', 'ctx-meio'], 'ctx-menos'),
      c(['tok-reenvio'], 'ctx-cresce'),
      c(['ctx-cresce', 'tok-janela'], 'ctx-alavancas'),
    ],
  },
  embeddings: {
    propositions: [
      p(
        'emb-vetor',
        'Embedding',
        'Um modelo de embeddings mapeia um texto para um vetor de dimensão fixa em que textos de significado próximo ficam próximos.',
      ),
      p(
        'emb-espaco',
        'Cada modelo, seu espaço',
        'Vetores de modelos diferentes não são comparáveis: a proximidade só tem sentido dentro do espaço de um mesmo modelo.',
      ),
      p(
        'emb-contrato',
        'Contrato do modelo',
        'Indexação e consulta usam o mesmo modelo, o mesmo pré-processamento e os prefixos de consulta e documento que o modelo espera.',
      ),
      p(
        'emb-reindexar',
        'Trocar de modelo exige reindexar',
        'Trocar o modelo de embeddings exige gerar de novo os vetores de todos os documentos.',
      ),
      p(
        'emb-limite',
        'Limite de entrada',
        'Modelos de embeddings têm um limite rígido de tokens de entrada, e muitas APIs truncam o excesso em silêncio.',
      ),
      p(
        'emb-invisivel',
        'Texto truncado é invisível',
        'O texto cortado pelo limite de entrada não entra no vetor e não pode ser encontrado pela busca.',
      ),
      p(
        'emb-chunk',
        'Chunk dimensionado pelo limite',
        'O tamanho de um trecho indexado é dimensionado pelo limite de entrada do modelo, contado com o tokenizador dele.',
      ),
      p(
        'emb-memoria',
        'Memória dos vetores',
        'A memória ocupada pelos vetores é aproximadamente N × dimensões × bytes por número.',
      ),
      p(
        'emb-reduzir',
        'Reduzir o custo dos vetores',
        'Truncar dimensões (modelos Matryoshka) e quantizar (int8 divide a memória por 4, binária por 32) reduzem o custo com alguma perda.',
      ),
      p(
        'emb-cego',
        'Ponto cego: termos exatos',
        'Embeddings representam significado aproximado e representam mal termos exatos, como códigos de produto, siglas e números.',
      ),
    ],
    chains: [
      c(['emb-espaco'], 'emb-contrato'),
      c(['emb-espaco'], 'emb-reindexar'),
      c(['emb-limite'], 'emb-invisivel'),
      c(['emb-invisivel', 'tok-contador'], 'emb-chunk'),
      c(['emb-memoria'], 'emb-reduzir'),
    ],
  },
  'similaridade-vetorial': {
    propositions: [
      p(
        'sim-medidas',
        'Três medidas',
        'O produto interno cresce com o comprimento dos vetores; o cosseno mede só o ângulo; na distância euclidiana, menor é mais parecido.',
      ),
      p(
        'sim-unitario',
        'Vetores normalizados',
        'Com vetores unitários, o cosseno é igual ao produto interno e ‖a − b‖² = 2 − 2·cos(a, b), então as três medidas ordenam igual.',
      ),
      p(
        'sim-comprimento',
        'Sem normalizar, o comprimento pesa',
        'Sem normalização, o produto interno mistura direção e comprimento e favorece vetores longos no ranking.',
      ),
      p(
        'sim-relativo',
        'Score relativo ao modelo',
        'O valor de similaridade depende do espaço do modelo e do corpus; o mesmo limiar não significa a mesma relevância em modelos diferentes.',
      ),
      p(
        'sim-calibrar',
        'Calibrar o limiar',
        'Um limiar de similaridade se escolhe medindo precisão e recall em uma amostra rotulada do próprio caso.',
      ),
      p(
        'sim-indice',
        'Métrica do índice',
        'Um índice aproximado é construído para uma métrica; consultá-lo com outra devolve vizinhos incoerentes sem erro, e trocar a métrica exige reconstruí-lo.',
      ),
    ],
    chains: [
      c(['sim-medidas'], 'sim-unitario'),
      c(['sim-medidas'], 'sim-comprimento'),
      c(['emb-espaco'], 'sim-relativo'),
      c(['sim-relativo'], 'sim-calibrar'),
    ],
  },
  'busca-vetorial': {
    propositions: [
      p(
        'knn-exato',
        'k-NN exato',
        'A busca exata compara a consulta com todos os vetores: é correta, com custo proporcional ao número de vetores.',
      ),
      p(
        'knn-ann',
        'Busca aproximada (ANN)',
        'A busca aproximada usa um índice para comparar a consulta com só uma fração dos vetores.',
      ),
      p(
        'knn-ivf',
        'IVF',
        'No IVF, os vetores são agrupados por k-means, e a consulta compara só os vetores dos nprobe clusters de centroide mais próximo.',
      ),
      p(
        'knn-perda',
        'ANN pode perder vizinhos',
        'Na busca aproximada, um vizinho verdadeiro que fica fora da fração visitada é perdido.',
      ),
      p(
        'knn-nprobe',
        'nprobe troca custo por recall',
        'Aumentar o nprobe visita mais clusters: aumenta o recall e o custo da consulta.',
      ),
    ],
    chains: [
      c(['knn-ann'], 'knn-ivf'),
      c(['knn-ann'], 'knn-perda'),
      c(['knn-ivf', 'knn-perda'], 'knn-nprobe'),
    ],
  },
  chunking: {
    propositions: [
      p(
        'chk-estrategias',
        'Estratégias de chunking',
        'Documentos podem ser divididos por tamanho fixo, por sentença ou de forma recursiva (parágrafo, depois frase, depois palavra), com ou sem overlap.',
      ),
      p(
        'chk-fixo',
        'Tamanho fixo corta ideias',
        'Cortar a cada N tokens pode separar uma ideia entre dois chunks.',
      ),
      p(
        'chk-overlap',
        'Overlap',
        'Repetir o final de um chunk no começo do próximo reduz a perda das ideias cortadas na fronteira.',
      ),
      p(
        'chk-tamanho',
        'Trade-off do tamanho',
        'Chunks pequenos são precisos, mas perdem contexto; chunks grandes carregam contexto, mas diluem o assunto num único vetor e gastam a janela.',
      ),
    ],
    chains: [c(['chk-fixo'], 'chk-overlap'), c(['emb-vetor', 'tok-janela'], 'chk-tamanho')],
  },
  'rag-basico': {
    propositions: [
      p(
        'rag-treino',
        'O modelo só sabe o que viu no treino',
        'Um LLM não conhece documentos que não estavam no seu treino, como os internos de uma empresa e os que mudaram depois.',
      ),
      p(
        'rag-def',
        'RAG',
        'RAG é recuperar os trechos relevantes e colocá-los no prompt na hora da pergunta, para o modelo responder com base neles.',
      ),
      p(
        'rag-vs-ft',
        'RAG em vez de retreinar',
        'Para fatos que mudam, entregar o texto no prompt é mais barato e mais rápido que retreinar o modelo a cada mudança.',
      ),
      p(
        'rag-tudo',
        'Não colar tudo no prompt',
        'Colar todos os documentos no prompt custa caro e demora a cada pergunta, e piora a resposta mesmo quando cabe na janela.',
      ),
      p(
        'rag-fases',
        'Indexação e consulta',
        'Um RAG tem duas fases: a indexação (chunks, embeddings, guardar vetor, texto e origem) roda quando os documentos mudam; a consulta roda a cada pergunta.',
      ),
      p(
        'rag-mesmo-modelo',
        'Pergunta com o mesmo modelo',
        'Na consulta, o embedding da pergunta é gerado com o mesmo modelo usado na indexação.',
      ),
      p(
        'rag-origem',
        'Guardar a origem permite citar',
        'Uma resposta só pode citar a fonte se a indexação guardou a origem de cada trecho.',
      ),
      p(
        'rag-honesto',
        'Saída honesta',
        'Sem a instrução de dizer que não encontrou a resposta, o modelo tende a inventar quando a busca falha.',
      ),
      p(
        'rag-prompt',
        'Prompt de RAG',
        'O prompt de RAG manda responder somente com os trechos, citar a fonte de cada afirmação e dizer quando a resposta não está neles.',
      ),
      p(
        'rag-depurar',
        'Depurar pela recuperação',
        'Para depurar um RAG, primeiro se verifica se o trecho certo chegou ao prompt: se não chegou, o problema é de recuperação; se chegou, é de prompt ou de gerador.',
      ),
    ],
    chains: [
      c(['rag-treino'], 'rag-def'),
      c(['rag-treino'], 'rag-vs-ft'),
      c(['ctx-meio', 'tok-janela'], 'rag-tudo'),
      c(['emb-contrato', 'rag-fases'], 'rag-mesmo-modelo'),
      c(['rag-fases'], 'rag-origem'),
      c(['rag-origem', 'rag-honesto'], 'rag-prompt'),
      c(['rag-fases'], 'rag-depurar'),
    ],
  },
  'rerank-e-busca-hibrida': {
    propositions: [
      p(
        'hyb-bm25',
        'BM25',
        'A busca lexical (BM25) acha por palavras, mas não reconhece paráfrases.',
      ),
      p(
        'hyb-hibrida',
        'Busca híbrida',
        'A busca híbrida roda a busca vetorial e a lexical e funde os rankings, cobrindo sentido e termos exatos.',
      ),
      p(
        'hyb-rrf',
        'RRF',
        'A Reciprocal Rank Fusion soma, para cada documento, 1/(60 + posição) em cada lista.',
      ),
      p(
        'hyb-reranker',
        'Reranker',
        'Um reranker (cross-encoder) lê consulta e trecho juntos e dá uma nota de relevância mais fina que a similaridade entre vetores.',
      ),
      p(
        'hyb-topn',
        'Rerank só nos melhores',
        'Como o reranker é caro, ele reordena só os N melhores candidatos, e depois se corta para o top-k final.',
      ),
    ],
    chains: [c(['emb-cego', 'hyb-bm25'], 'hyb-hibrida'), c(['hyb-reranker'], 'hyb-topn')],
  },
  'avaliacao-de-rag': {
    propositions: [
      p(
        'evr-gabarito',
        'Conjunto com gabarito',
        'Avaliar um RAG exige perguntas com gabarito de quais trechos respondem cada uma.',
      ),
      p(
        'evr-precision',
        'precision@k',
        'precision@k é a fração dos k trechos devolvidos que são relevantes.',
      ),
      p(
        'evr-recall',
        'recall@k',
        'recall@k é a fração dos trechos relevantes existentes que aparece entre os k devolvidos.',
      ),
      p(
        'evr-tensao',
        'Tensão ao variar k',
        'Aumentar k tende a subir o recall@k e a baixar a precision@k.',
      ),
      p(
        'evr-fidelidade',
        'Fidelidade',
        'Fidelidade mede se a resposta se sustenta nos trechos recuperados.',
      ),
      p(
        'evr-separar',
        'Medir as etapas separadas',
        'Medir recuperação e geração separadamente mostra se a correção cabe ao retriever, ao chunking ou ao gerador.',
      ),
    ],
    chains: [
      c(['evr-precision', 'evr-recall'], 'evr-tensao'),
      c(['evr-recall', 'evr-fidelidade', 'rag-depurar'], 'evr-separar'),
    ],
  },
  'agentes-e-ferramentas': {
    propositions: [
      p(
        'agt-react',
        'Loop ReAct',
        'Um agente repete pensar, agir com uma ferramenta e observar o resultado até dar a resposta final ou atingir o limite de passos.',
      ),
      p(
        'agt-codigo',
        'Quem executa é o código',
        'O modelo só emite a chamada de ferramenta (nome e argumentos); o código da aplicação a executa e devolve o resultado.',
      ),
      p(
        'agt-ferramenta',
        'Definição de ferramenta',
        'Cada ferramenta é definida por nome, descrição e esquema de argumentos.',
      ),
      p(
        'agt-descricao',
        'Descrições guiam a escolha',
        'O modelo escolhe ferramentas pelo que as descrições dizem, então descrições melhores melhoram a escolha.',
      ),
    ],
    chains: [c(['agt-ferramenta'], 'agt-descricao')],
  },
  'avaliacao-de-agentes': {
    propositions: [
      p(
        'eva-camadas',
        'Três camadas',
        'Um agente se avalia pelo resultado (a tarefa foi cumprida), pela trajetória (ferramentas, argumentos, passos) e pelo custo (passos, tokens, tempo).',
      ),
      p(
        'eva-variacao',
        'Execuções variam',
        'O mesmo agente pode seguir trajetórias diferentes e chegar a resultados diferentes em execuções repetidas.',
      ),
      p(
        'eva-taxa',
        'Reportar a taxa',
        'Cada caso de avaliação de um agente roda várias vezes, e se reporta a taxa de sucesso.',
      ),
      p(
        'eva-trace',
        'Guardar o trace',
        'Guardar o trace de cada execução é o que permite entender por que ela falhou.',
      ),
    ],
    chains: [c(['agt-react'], 'eva-camadas'), c(['eva-variacao'], 'eva-taxa')],
  },
};

export const withPropositions = (concept: Concept): Concept => {
  const g = GRAPH[concept.id];
  return g ? { ...concept, ...g } : concept;
};
