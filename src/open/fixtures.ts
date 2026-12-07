// Lote gerado válido, usado nos testes do validador, do pipeline e do servidor.
import type { WireBundle, WireChoice, WireConcept } from './schema';

export const wireChoice = (tag: string, level?: 1 | 2 | 3): WireChoice => ({
  prompt: `Pergunta ${tag}: qual afirmação descreve corretamente o comportamento?`,
  options: [
    `Afirmação correta ${tag} sobre o protocolo`,
    `Concepção errada A ${tag} sobre o protocolo`,
    `Concepção errada B ${tag} sobre o protocolo`,
  ],
  misconceptions: [null, 'confunde A', 'confunde B'],
  correct: 0,
  explanation: `A opção correta de ${tag} segue da definição do protocolo, e as outras repetem confusões comuns.`,
  ...(level ? { level } : {}),
});

export const wireConcept = (id: string, prerequisites: string[] = []): WireConcept => ({
  id,
  title: `Conceito ${id}`,
  summary: `Resumo do conceito ${id} em linguagem de engenheiro de software.`,
  prerequisites,
  diagnostic: [wireChoice(`${id}-d1`, 3), wireChoice(`${id}-d2`, 2), wireChoice(`${id}-d3`, 1)],
  lesson: [
    {
      kind: 'predict',
      prompt: `Antes de ler, o que você espera de ${id} no dia a dia?`,
      options: ['Uma coisa simples', 'Uma coisa complexa'],
      reveal: `Na prática ${id} é mais simples do que parece, e a lição mostra o porquê.`,
    },
    {
      kind: 'explain',
      markdown: `Primeiro passo de ${id}: a ideia central, dita de forma direta e verificável.`,
      altMarkdown: `Mesmo passo de ${id}, por outro ângulo: uma analogia com algo conhecido do dia a dia.`,
    },
    { kind: 'check', item: wireChoice(`${id}-c1`) },
    {
      kind: 'explain',
      markdown: `Segundo passo de ${id}: a consequência prática que decorre do primeiro passo.`,
      altMarkdown: `Segundo passo de ${id} por outro ângulo, com um exemplo de uso em produção.`,
    },
    { kind: 'check', item: wireChoice(`${id}-c2`) },
  ],
  practice: [
    { context: 'Serviço interno', differentContext: false, item: wireChoice(`${id}-p1`) },
    { context: 'Produto de dados', differentContext: true, item: wireChoice(`${id}-p2`) },
  ],
  uncertain: [],
  propositions: [
    {
      id: `${id}-ideia-a`,
      name: `Ideia A de ${id}`,
      statement: `A primeira ideia de ${id} vale sempre.`,
    },
    {
      id: `${id}-ideia-b`,
      name: `Ideia B de ${id}`,
      statement: `A segunda ideia de ${id} decorre da primeira.`,
    },
  ],
  chains: [{ premises: [`${id}-ideia-a`], conclusion: `${id}-ideia-b` }],
});

export const validBundle = (): WireBundle => ({
  concepts: [wireConcept('base-do-tema'), wireConcept('tema-meta', ['base-do-tema'])],
});
