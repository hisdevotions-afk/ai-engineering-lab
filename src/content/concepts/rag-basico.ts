import {
  choice,
  concept,
  free,
  hintsFor,
  labTask,
  practiceChoice,
  practiceFree,
  practiceLab,
} from '../helpers';

/** Uma frase só para o aluno: cada passo da lição ensina UM passo de raciocínio e é verificado. */

const FRETE = 'A partir de quanto o frete é grátis?';
const PARCELAR = 'Posso parcelar a compra no cartão?';

// Lab de objetivo: o aluno descobre que o retriever muda o k necessário.
// Com BM25 (palavras iguais) a resposta só chega com k = 2; com a busca vetorial (sentido), com k = 1.
const labMenorK = labTask(
  'rag-builder',
  `A pergunta é “${FRETE}”. Faça o contexto enviado ao gerador trazer a resposta usando só 1 trecho (top-k = 1).`,
  (s) => {
    if (s.question !== FRETE) return { ok: false, hint: `Volte para a pergunta “${FRETE}”.` };
    if (s.answerSupported === true && s.topK === 1) return { ok: true };
    if (s.answerSupported === true)
      return {
        ok: false,
        hint: `Com k = ${String(s.topK)} a resposta chegou, mas junto vieram trechos que não ajudam. Volte o k para 1: o que mais você pode mudar para o trecho certo vir em primeiro?`,
      };
    return {
      ok: false,
      hint: 'O trecho com a resposta não chegou ao prompt. O BM25 procura palavras iguais às da pergunta; a busca vetorial procura sentido parecido. Compare os dois.',
    };
  },
  { question: FRETE, retriever: 'bm25', topK: 1 },
  'Para a mesma pergunta, o BM25 precisou de 2 trechos e a busca vetorial achou a resposta com 1: o retriever muda quanto contexto o RAG precisa.',
);

export const ragBasico = concept({
  id: 'rag-basico',
  title: 'RAG básico',
  summary:
    'Recuperar trechos relevantes e colocá-los no prompt para o modelo responder com base neles.',
  prerequisites: ['busca-vetorial', 'chunking', 'engenharia-de-contexto'],
  labId: 'rag-builder',
  diagnostic: [
    choice(
      'rag-d1',
      'Qual é a sequência básica de um RAG?',
      [
        'Recuperar trechos → montar o prompt com eles → gerar a resposta',
        ['Gerar a resposta → procurar fontes para justificar', 'gerar e depois buscar'],
        ['Treinar o modelo de novo com os documentos', 'RAG = fine-tuning'],
        ['Traduzir a pergunta → responder → resumir', 'tradução'],
      ],
      0,
      'RAG = Retrieval-Augmented Generation: busca primeiro, depois gera com o material recuperado no contexto.',
    ),
    choice(
      'rag-d2',
      'Qual vantagem do RAG sobre depender só do que o modelo “lembra”?',
      [
        'Dá acesso a informação atual ou privada e permite citar a fonte, sem retreinar',
        ['Garante que o modelo nunca erra', 'zero alucinação garantida'],
        ['Aumenta a janela de contexto do modelo', 'aumenta a janela'],
        ['Dispensa o modelo de linguagem', 'dispensa o LLM'],
      ],
      0,
      'O conhecimento fica nos documentos, que podem ser atualizados a qualquer hora. Reduz alucinação, mas não a elimina.',
    ),
    choice(
      'rag-d3',
      'A busca trouxe trechos irrelevantes. O que tende a acontecer com a resposta?',
      [
        'O modelo pode responder errado ou inventar, mesmo com um bom gerador',
        ['O modelo ignora o contexto ruim e acerta', 'contexto ruim é ignorado'],
        ['O modelo recusa responder sempre', 'sempre recusa'],
        ['Nada: a qualidade depende só do gerador', 'gerador decide tudo'],
      ],
      0,
      '“Lixo entra, lixo sai”: a qualidade do RAG é limitada pela recuperação. Gerador bom não compensa contexto errado.',
    ),
    free('rag-d4', 'Explique por que o RAG ajuda a reduzir alucinações.', {
      misconceptions: ['fine-tuning', 'fine tuning', 'retreina', 'treina o modelo'].map((k) => ({
        pattern: [k],
        feedback:
          'RAG não retreina o modelo: ele busca trechos e os coloca no prompt, sem alterar os pesos.',
      })),
      criteria: [
        {
          id: 'contexto',
          description: 'diz que o modelo recebe trechos/documentos reais no prompt',
          keywords: [
            ['trecho', 'documento', 'contexto', 'fonte', 'recuper', 'passage', 'informac'],
          ],
          weight: 1,
        },
        {
          id: 'base',
          description:
            'diz que a resposta se baseia nesse material em vez de só na memória do modelo',
          keywords: [
            [
              'com base',
              'baseia',
              'baseada',
              'baseado',
              'fundament',
              'apoia',
              'apoiad',
              'em cima',
              'memoria',
              'invent',
            ],
          ],
          weight: 1,
        },
      ],
    }),
  ],
  lesson: [
    {
      kind: 'predict',
      prompt:
        'Um RAG responde errado: “o prazo de devolução é 7 dias”, mas o manual diz 30. Qual etapa você investiga primeiro?',
      options: [
        { id: 'a', text: 'O gerador: trocar por um modelo maior' },
        { id: 'b', text: 'A recuperação: o trecho com “30 dias” foi trazido?' },
        { id: 'c', text: 'A janela de contexto' },
      ],
      reveal:
        'Comece pela recuperação. Se o trecho certo nem chegou ao prompt, nenhum gerador consegue acertar. Esta lição monta o raciocínio que leva a essa resposta.',
    },

    // Passo 1: o problema que o RAG resolve
    {
      kind: 'explain',
      markdown: `Um modelo de linguagem só sabe o que viu no treino. Os documentos da sua empresa (políticas, manuais, tickets) não estavam lá, e mudam toda semana.

Existem dois caminhos para o modelo usar esse conhecimento:

- **Retreinar** (fine-tuning): caro, lento e ruim para fatos que mudam. A cada mudança de política, outro treino.
- **Entregar o texto certo no prompt**, na hora da pergunta. Isso é o RAG.

E por que não colar todos os documentos no prompt? Um manual de 2.000 páginas passa de **1 milhão de tokens**. Mesmo que coubesse na janela, você pagaria e esperaria por todos esses tokens **a cada pergunta**, e o modelo acerta menos quando a resposta está enterrada num contexto enorme. O RAG manda só os poucos trechos que importam.`,
      altMarkdown: `Pense numa prova com consulta. Você não decora a biblioteca inteira (retreinar), nem leva a biblioteca para a carteira (colar tudo no prompt). Você leva as **páginas certas** para aquela pergunta.

O RAG é o assistente que, a cada pergunta, vai à biblioteca, separa essas poucas páginas e as coloca na sua mesa. Quando a política muda, basta trocar a página na estante: ninguém precisa estudar de novo.`,
    },
    {
      kind: 'check',
      item: choice(
        'rag-c-porque',
        'Sua empresa tem 300 PDFs de políticas que mudam todo mês. Qual abordagem é a mais adequada para um assistente que responde sobre elas?',
        [
          'Indexar os PDFs e, a cada pergunta, buscar os trechos relevantes e colocá-los no prompt',
          [
            'Fazer fine-tuning do modelo todo mês com os PDFs novos',
            'retreinar para fatos que mudam',
          ],
          ['Colar os 300 PDFs no prompt de toda pergunta', 'contexto infinito resolve'],
          ['Confiar no que o modelo já sabe sobre a empresa', 'o modelo já conhece seus dados'],
        ],
        0,
        'Fatos que mudam pedem conhecimento fora do modelo, atualizado na fonte. O RAG busca só o que importa a cada pergunta.',
      ),
    },

    // Passo 2: as duas fases
    {
      kind: 'explain',
      visual: { kind: 'scene', id: 'rag-pipeline' },
      markdown: `Um RAG tem duas fases, e confundir as duas é a origem de muitos bugs.

**Indexação** roda uma vez, e de novo quando os documentos mudam: dividir em chunks, gerar o embedding de cada chunk e guardar **vetor + texto + origem**.

**Consulta** roda a cada pergunta: gerar o embedding da pergunta com o **mesmo** modelo, buscar os top-k chunks mais próximos, montar o prompt e gerar.

\`\`\`ts
// Indexação: uma vez (e quando os documentos mudarem)
for (const doc of documentos) {
  for (const trecho of dividir(doc.texto, { tamanho: 800, overlap: 100 })) {
    await banco.inserir({
      vetor: await embed(trecho), // mesmo modelo usado na consulta
      texto: trecho,
      fonte: doc.arquivo, // guardar a origem permite citar depois
    });
  }
}

// Consulta: a cada pergunta
const trechos = await banco.buscar(await embed(pergunta), { k: 4 });
const resposta = await llm(montarPrompt(pergunta, trechos));
\`\`\`

O custo por pergunta é **um** embedding, uma busca e uma chamada ao modelo. Reprocessar os documentos a cada pergunta seria o erro mais caro possível.`,
      altMarkdown: `Pense numa biblioteca. **Indexar** é catalogar: cortar os livros em fichas, dar a cada ficha um endereço na estante e anotar de que livro ela veio. Isso se faz uma vez, e de novo quando chega livro novo.

**Consultar** é o atendimento no balcão: a pergunta recebe um endereço no **mesmo** sistema de catalogação, o bibliotecário pega as fichas mais próximas e responde lendo só elas. Ninguém recataloga a biblioteca a cada pessoa no balcão.`,
    },
    {
      kind: 'check',
      item: choice(
        'rag-c-fases',
        'O que precisa rodar a cada pergunta do usuário?',
        [
          'Gerar o embedding da pergunta, buscar os top-k trechos e gerar a resposta',
          [
            'Dividir e gerar o embedding de todos os documentos de novo',
            'reindexar a cada pergunta',
          ],
          [
            'Só gerar a resposta: a busca já foi feita na indexação',
            'a busca acontece na indexação',
          ],
          ['Retreinar o modelo de embeddings com a pergunta', 'treinar a cada pergunta'],
        ],
        0,
        'A indexação prepara os vetores dos documentos; a consulta só precisa do vetor da pergunta, da busca e da geração.',
      ),
    },

    // Passo 3: o prompt
    {
      kind: 'explain',
      markdown: `Recuperar o trecho certo é metade do trabalho. A outra metade é o **prompt** dizer ao modelo como usar os trechos:

\`\`\`text
Responda à pergunta usando SOMENTE os trechos abaixo.
Cite a fonte de cada afirmação no formato [n].
Se a resposta não estiver nos trechos, diga que não encontrou.

[1] (politica-trocas.pdf) Trocas podem ser feitas em até 30 dias...
[2] (frete.pdf) O frete é grátis a partir de R$ 199,00...

Pergunta: Qual o prazo para trocar um produto?
\`\`\`

Cada linha tem uma função:

- **“Somente os trechos”** prende a resposta ao material, em vez da memória do modelo.
- **“Cite a fonte”** deixa a resposta verificável, e só funciona porque a indexação guardou a origem.
- **“Diga que não encontrou”** dá ao modelo uma saída honesta. Sem ela, quando a busca falha, ele tende a inventar.

A ordem também importa: em contextos longos, modelos usam melhor o que está no **começo e no fim** e perdem o que fica no meio. Poucos trechos bons valem mais que muitos trechos médios.`,
      altMarkdown: `Imagine que você entrega a um estagiário uma pilha de páginas e uma pergunta. Se você só disser “responda”, ele pode responder de cabeça. Diga três coisas: **use só estas páginas**, **diga de qual página tirou cada coisa** e **se não estiver aqui, me avise**.

E não entregue cinquenta páginas: ele lê com atenção as primeiras e as últimas e passa batido pelo meio.`,
    },
    {
      kind: 'check',
      item: free(
        'rag-c-naosei',
        'Por que o prompt de um RAG deve mandar o modelo dizer que não encontrou quando a resposta não está nos trechos?',
        {
          criteria: [
            {
              id: 'inventar',
              description:
                'diz que, sem essa saída, o modelo tende a inventar ou responder de memória',
              keywords: [
                [
                  'invent',
                  'alucin',
                  'chut',
                  'de cabeca',
                  'memoria',
                  'conhecimento proprio',
                  'treino',
                ],
              ],
              weight: 1,
            },
            {
              id: 'base',
              description: 'liga a resposta ao material recuperado (contexto, documentos, fontes)',
              keywords: [
                ['contexto', 'document', 'fonte', 'recuper', 'material', 'base de conhecimento'],
              ],
              weight: 1,
            },
          ],
          misconceptions: [
            {
              pattern: ['nunca erra'],
              feedback:
                'Nenhuma instrução garante que o modelo nunca erra. Ela dá uma saída honesta quando a busca falha.',
            },
          ],
        },
      ),
    },

    // Passo 4: quanto contexto (lab de objetivo)
    { kind: 'lab', task: labMenorK },
    {
      kind: 'check',
      item: choice(
        'rag-c1',
        'O top-k está em 1 e a pergunta precisa de duas informações que estão em trechos diferentes. O que provavelmente acontece?',
        [
          'A resposta fica incompleta, pois só um trecho chegou ao prompt',
          [
            'Funciona igual, pois o modelo completa com o que sabe',
            'o modelo completa o que faltar',
          ],
          ['O sistema aumenta o k sozinho', 'o k se ajusta sozinho'],
          ['A resposta fica sempre mais correta', 'k menor é sempre melhor'],
        ],
        0,
        'Com k pequeno demais, falta informação. Com k grande demais, entra ruído e gasta janela. É um ajuste, e depende também do retriever.',
      ),
    },

    // Passo 5: depurar por sintoma
    {
      kind: 'explain',
      markdown: `Agora você tem o mapa para depurar. Olhe primeiro **o que chegou ao prompt**, depois a resposta:

- **O trecho certo não chegou** → problema de recuperação: chunking que corta a resposta, k baixo, retriever que não casa com a pergunta.
- **O trecho certo chegou, mas a resposta está errada** → problema de prompt ou de gerador: instrução fraca, trechos demais, contexto confuso.
- **A resposta está certa, mas sem fonte** → a indexação não guardou a origem, ou o prompt não pede citação.
- **A resposta é uma informação antiga** → índice desatualizado: os documentos mudaram e não foram reindexados.

Por isso o primeiro passo, no começo da lição, era olhar a recuperação: é a pergunta mais barata de responder e elimina metade das causas.`,
      altMarkdown: `É como um médico com sintomas. **Febre sem infecção** aponta para um lugar, **infecção sem febre** para outro. No RAG, o exame é sempre o mesmo: abrir o prompt e ver se o trecho certo está lá.

- Não está → o problema mora antes do prompt (busca, chunking, k).
- Está, e a resposta erra → o problema mora no prompt ou no modelo.`,
    },
    {
      kind: 'check',
      item: choice(
        'rag-c-sintoma',
        'Você abriu o prompt e o trecho com a resposta certa está lá, mas o modelo respondeu outra coisa. Onde está o problema mais provável?',
        [
          'No prompt ou no gerador: a recuperação já fez a parte dela',
          ['Na recuperação: é preciso aumentar o k', 'a culpa é sempre da busca'],
          ['No chunking: os chunks estão pequenos demais', 'chunking explica tudo'],
          ['No modelo de embeddings: é preciso trocar', 'trocar o embedder resolve'],
        ],
        0,
        'Se o trecho certo chegou, a busca funcionou. Investigue a instrução do prompt, a quantidade de trechos e o modelo gerador.',
      ),
    },
  ],
  practice: hintsFor(
    [
      practiceLab(
        'rag-p1',
        labTask(
          'rag-builder',
          `Clientes perguntam “${PARCELAR}” e o assistente não responde. Faça o contexto enviado ao gerador trazer a resposta.`,
          (s) => {
            if (s.question !== PARCELAR)
              return { ok: false, hint: `Use a pergunta “${PARCELAR}”.` };
            return s.answerSupported === true
              ? { ok: true }
              : {
                  ok: false,
                  hint: 'A resposta usa palavras diferentes das da pergunta. O que você pode mudar na forma de cortar, buscar ou na quantidade de trechos?',
                };
          },
          { question: PARCELAR, retriever: 'vector', topK: 1 },
          'Quando a resposta usa palavras diferentes das da pergunta (“parcelar” e “10 vezes sem juros”), a recuperação precisa de mais trechos, de outro corte ou de outro retriever.',
        ),
        'Loja virtual',
        false,
      ),
      practiceChoice(
        choice(
          'rag-p2',
          'Contexto: assistente médico interno. A política exige que toda resposta cite o documento de origem. O que torna isso possível?',
          [
            'Guardar, junto de cada chunk, o documento e a página de origem, e incluí-los no prompt',
            ['Pedir ao modelo para lembrar a fonte do treinamento', 'o modelo lembra a fonte'],
            ['Aumentar a temperatura', 'temperatura muda a citação'],
            ['Usar um modelo maior', 'modelo maior cita sozinho'],
          ],
          0,
          'Metadados de origem acompanham cada chunk; o prompt os repassa ao gerador para citação verificável.',
        ),
        'Saúde e conformidade',
        true,
      ),
      practiceChoice(
        choice(
          'rag-p3',
          'Contexto: e-commerce. A tabela de preços mudou na segunda-feira, mas na quarta o assistente ainda responde com o preço antigo, citando a fonte certa. O que aconteceu?',
          [
            'Os documentos mudaram, mas o índice não foi atualizado: os chunks antigos continuam lá',
            ['O modelo decorou o preço antigo no treino', 'o modelo decora preços'],
            ['O k está baixo demais', 'k baixo causa dado velho'],
            ['O embedder não entende números', 'embeddings ignoram números'],
          ],
          0,
          'A indexação é uma fase separada: quando o documento muda, os chunks precisam ser reindexados e os antigos removidos.',
        ),
        'Varejo',
        true,
      ),
      practiceChoice(
        choice(
          'rag-p4',
          'Contexto: RH. Perguntam sobre uma licença que não existe na política, e o assistente responde com regras detalhadas, mas inventadas. Qual ajuste ataca a causa?',
          [
            'Instruir no prompt: responder só com os trechos e dizer que não encontrou quando a resposta não estiver neles',
            ['Aumentar o top-k para 20', 'mais contexto evita invenção'],
            ['Trocar por um modelo maior', 'modelo maior não inventa'],
            ['Diminuir o tamanho dos chunks', 'chunk menor evita invenção'],
          ],
          0,
          'Sem uma saída honesta, o modelo preenche a lacuna. A instrução de abstenção, junto com a citação, torna a falta de resposta visível.',
        ),
        'Recursos humanos',
        true,
      ),
      practiceFree(
        free(
          'rag-p5',
          'Contexto: revisão de código. Um colega escreveu um RAG que, a cada pergunta, lê todos os PDFs, divide em chunks e gera os embeddings. Explique o problema e como o código deveria se organizar.',
          {
            criteria: [
              {
                id: 'indexacao',
                description:
                  'diz que dividir e gerar embeddings dos documentos é indexação, feita uma vez (ou quando mudam)',
                keywords: [
                  ['uma vez', 'indexa', 'antes', 'previamente', 'quando mudar', 'offline'],
                  ['embedd', 'vetor', 'chunk', 'dividir', 'document'],
                ],
                weight: 1,
              },
              {
                id: 'custo',
                description: 'aponta o custo/lentidão de reprocessar a cada pergunta',
                keywords: [['lento', 'caro', 'custo', 'demora', 'latencia', 'desperdic', 'tempo']],
                weight: 1,
              },
            ],
          },
        ),
        'Revisão de código',
        true,
      ),
      practiceChoice(
        choice(
          'rag-p6',
          'Contexto: base jurídica. Para “garantir”, a equipe passou a enviar 20 trechos por pergunta. A resposta certa está no 10º trecho, e o modelo passou a errar mais. Por quê?',
          [
            'Em contextos longos, o modelo usa pior o que está no meio; trechos demais diluem o que importa',
            ['20 trechos estouram sempre a janela de contexto', 'sempre estoura a janela'],
            ['O modelo só lê o primeiro trecho', 'só o primeiro conta'],
            ['Mais trechos sempre melhoram a resposta', 'mais contexto é sempre melhor'],
          ],
          0,
          'Poucos trechos bons, bem ordenados, valem mais que muitos médios. Reduzir o k ou reordenar (rerank) costuma ajudar.',
        ),
        'Jurídico',
        true,
      ),
    ],
    {
      'rag-p1': [
        'Qual etapa do pipeline você ainda não cumpriu?',
        'Este problema usa: as etapas do pipeline RAG (indexar, recuperar, gerar).',
        'Monte o pipeline completo: fatiar, indexar, recuperar os trechos relevantes e passá-los ao modelo para gerar a resposta.',
      ],
      'rag-p2': [
        'De onde o modelo sabe de qual documento veio cada trecho?',
        'Este problema usa: metadados de origem e citação.',
        'Cada chunk carrega a sua fonte como metadado; a resposta cita os trechos que o modelo recebeu.',
      ],
      'rag-p3': [
        'A fonte citada está certa. Então o que pode ter ficado velho?',
        'Este problema usa: atualização do índice (staleness).',
        'O índice mantém a versão antiga do documento até ser reindexado; é preciso reindexar quando a fonte muda.',
      ],
      'rag-p4': [
        'Havia algum trecho sobre essa licença para o modelo ler?',
        'Este problema usa: ancoragem e recusa quando a evidência não existe.',
        'Instrua e verifique que a resposta só use os trechos recuperados e diga que não encontrou quando eles não cobrem a pergunta.',
      ],
      'rag-p5': [
        'Quais etapas do pipeline mudam a cada pergunta e quais só quando os documentos mudam?',
        'Este problema usa: indexação offline versus consulta online.',
        'Indexe uma vez (fatiar e gerar embeddings) e, a cada pergunta, só embede a consulta e busque no índice.',
      ],
      'rag-p6': [
        'Mais contexto sempre significa melhor resposta? Onde o modelo presta mais atenção?',
        'Este problema usa: seleção de top-k e efeito de posição no contexto.',
        'Mandar muitos trechos dilui a evidência e o modelo se perde no meio; use top-k menor, boa ordenação e reranker.',
      ],
    },
  ),
});
