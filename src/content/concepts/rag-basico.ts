import { choice, concept, free, labTask, practiceChoice, practiceLab } from '../helpers';

const task = labTask(
  'rag-builder',
  'No construtor de RAG, monte o pipeline com o retriever vetorial e top-k = 3 e gere uma resposta.',
  (s) => {
    if (s.retriever !== 'vector') return { ok: false, hint: 'Escolha o retriever vetorial.' };
    if (s.topK !== 3) return { ok: false, hint: 'Ajuste o top-k para 3.' };
    return typeof s.answer === 'string' && s.answer.length > 0
      ? { ok: true }
      : { ok: false, hint: 'Execute o pipeline para gerar a resposta.' };
  },
);

export const ragBasico = concept({
  id: 'rag-basico',
  title: 'RAG básico',
  summary:
    'Recuperar trechos relevantes e colocá-los no prompt para o modelo responder com base neles.',
  prerequisites: ['busca-vetorial', 'chunking'],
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
      misconceptions: [
        {
          pattern: ['fine-tuning'],
          feedback:
            'RAG não retreina o modelo: ele busca trechos e os coloca no prompt, sem alterar os pesos.',
        },
        {
          pattern: ['fine tuning'],
          feedback:
            'RAG não retreina o modelo: ele busca trechos e os coloca no prompt, sem alterar os pesos.',
        },
        {
          pattern: ['retreina'],
          feedback:
            'RAG não retreina o modelo: ele busca trechos e os coloca no prompt, sem alterar os pesos.',
        },
        {
          pattern: ['treina o modelo'],
          feedback:
            'RAG não retreina o modelo: ele busca trechos e os coloca no prompt, sem alterar os pesos.',
        },
      ],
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
              'inventa',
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
        'Comece pela recuperação. Se o trecho certo nem chegou ao prompt, nenhum gerador consegue acertar.',
    },
    {
      kind: 'explain',
      markdown:
        'Um RAG tem etapas visíveis: **documentos → chunker → embedder → retriever → montagem do prompt → gerador**.\n\n1. Indexação: dividimos, geramos embeddings e guardamos.\n2. Consulta: embedamos a pergunta e buscamos os **top-k** chunks.\n3. Montamos um prompt: “Responda **só** com base nos trechos abaixo…”.\n4. O modelo gera a resposta e pode citar as fontes.\n\nSe a resposta está errada, depure etapa por etapa: **a recuperação trouxe o trecho certo?**',
      altMarkdown:
        'É uma prova com consulta. Primeiro alguém (o retriever) separa as páginas certas do livro e deixa na sua mesa. Depois você (o modelo) escreve a resposta olhando essas páginas. Se separaram as páginas erradas, não importa o quanto você seja bom: a resposta sai errada.',
    },
    { kind: 'lab', task },
    {
      kind: 'check',
      item: choice(
        'rag-c1',
        'O top-k está em 1 e a pergunta precisa de duas informações em trechos diferentes. O que provavelmente acontece?',
        [
          'A resposta fica incompleta, pois só um trecho chegou ao prompt',
          ['Funciona igual, pois o modelo completa com o que sabe', 'modelo completa'],
          ['O sistema aumenta o k sozinho', 'k automático'],
          ['A resposta fica sempre mais correta', 'k=1 é melhor'],
        ],
        0,
        'Com k pequeno demais, falta informação. Com k grande demais, entra ruído e gasta janela. É um ajuste.',
      ),
    },
  ],
  practice: [
    practiceLab(
      'rag-p1',
      labTask(
        'rag-builder',
        'No lab, aumente o top-k para 5 e gere a resposta. Observe o que entra no prompt.',
        (s) => {
          if (s.topK !== 5) return { ok: false, hint: 'Ajuste o top-k para 5.' };
          return typeof s.answer === 'string' && s.answer.length > 0
            ? { ok: true }
            : { ok: false, hint: 'Execute o pipeline.' };
        },
      ),
      'Assistente de RH',
      false,
    ),
    practiceChoice(
      choice(
        'rag-p2',
        'Contexto: assistente médico interno. A política exige que toda resposta cite o documento de origem. O que no RAG torna isso possível?',
        [
          'Guardar, junto de cada chunk, o documento e a página de origem, e incluí-los no prompt',
          ['Pedir ao modelo para lembrar a fonte do treinamento', 'o modelo lembra'],
          ['Aumentar a temperatura', 'temperatura'],
          ['Usar um modelo maior', 'maior = cita'],
        ],
        0,
        'Metadados de origem acompanham cada chunk; o prompt os repassa ao gerador para citação verificável.',
      ),
      'Saúde e conformidade',
      true,
    ),
  ],
});
