/** Base de conhecimento fictícia (loja "Bem-Te-Vi") usada nos labs de chunking, RAG e agentes. */
export interface KbDoc {
  id: string;
  title: string;
  text: string;
}
export interface KbQuestion {
  id: string;
  question: string;
  /** documentos que contêm a resposta */
  relevant: string[];
  /** frase-chave esperada na resposta */
  expected: string;
}

export const KB_DOCS: KbDoc[] = [
  {
    id: 'troca',
    title: 'Trocas e devoluções',
    text: 'Você pode trocar ou devolver qualquer produto em até 30 dias corridos após o recebimento. O item deve estar sem uso e na embalagem original. A primeira troca não tem custo de frete. Depois do prazo de 30 dias, só aceitamos troca por defeito de fabricação.',
  },
  {
    id: 'frete',
    title: 'Entrega e frete',
    text: 'O prazo de entrega é de 3 a 7 dias úteis para as capitais e de 7 a 12 dias úteis para o interior. Compras acima de R$ 199,00 têm frete grátis para todo o Brasil. Você recebe o código de rastreio por e-mail assim que o pedido sai do centro de distribuição.',
  },
  {
    id: 'pagamento',
    title: 'Formas de pagamento',
    text: 'Aceitamos cartão de crédito em até 10 vezes sem juros, Pix e boleto bancário. No Pix há 5% de desconto no valor total. O boleto vence em 3 dias e o pedido só é separado depois da confirmação do pagamento.',
  },
  {
    id: 'garantia',
    title: 'Garantia dos produtos',
    text: 'Todos os produtos têm garantia legal de 90 dias. Eletrônicos têm garantia estendida de 12 meses diretamente com a loja. A garantia cobre defeitos de fabricação e não cobre quedas, contato com líquidos ou mau uso.',
  },
  {
    id: 'cancelamento',
    title: 'Cancelamento de pedidos',
    text: 'Pedidos podem ser cancelados gratuitamente antes do envio, pela área Meus Pedidos. Depois do envio, recuse a entrega ou solicite a devolução. O estorno no cartão aparece em até duas faturas e o dinheiro do Pix volta em até 2 dias úteis.',
  },
  {
    id: 'privacidade',
    title: 'Privacidade e dados',
    text: 'Seguimos a LGPD: coletamos apenas os dados necessários para entregar seu pedido. Você pode pedir a exclusão da conta e de todos os seus dados a qualquer momento, pelo e-mail privacidade@bemtevi.example. Não vendemos seus dados a terceiros.',
  },
  {
    id: 'fidelidade',
    title: 'Programa de fidelidade',
    text: 'A cada R$ 1,00 em compras você ganha 1 ponto. Cada 100 pontos valem R$ 5,00 de desconto na próxima compra. Os pontos expiram depois de 12 meses sem nenhuma compra na conta.',
  },
  {
    id: 'atendimento',
    title: 'Atendimento ao cliente',
    text: 'Nosso atendimento funciona de segunda a sexta, das 8h às 18h, por chat e telefone. Aos sábados atendemos somente por chat, das 9h às 13h. Pedidos urgentes têm prioridade quando você informa o número do pedido.',
  },
  {
    id: 'assinatura',
    title: 'Clube Bem-Te-Vi',
    text: 'O Clube Bem-Te-Vi custa R$ 29,90 por mês e dá frete grátis em todas as compras, sem valor mínimo. Você pode cancelar a assinatura quando quiser, sem multa. O cancelamento vale a partir do próximo ciclo de cobrança.',
  },
  {
    id: 'presente',
    title: 'Compras para presente',
    text: 'Na hora de finalizar a compra, escolha embalagem de presente por R$ 8,00 e escreva um cartão com sua mensagem. A nota fiscal não vai dentro do pacote. O presenteado pode trocar o produto em até 30 dias usando apenas o código do pedido.',
  },
];

export const KB_QUESTIONS: KbQuestion[] = [
  {
    id: 'k1',
    question: 'Qual o prazo para trocar um produto?',
    relevant: ['troca'],
    expected: '30 dias',
  },
  {
    id: 'k2',
    question: 'A partir de quanto o frete é grátis?',
    relevant: ['frete'],
    expected: 'R$ 199,00',
  },
  {
    id: 'k3',
    question: 'Posso parcelar a compra no cartão?',
    relevant: ['pagamento'],
    expected: '10 vezes sem juros',
  },
  {
    id: 'k4',
    question: 'Quanto tempo dura a garantia de um eletrônico?',
    relevant: ['garantia'],
    expected: '12 meses',
  },
  {
    id: 'k5',
    question: 'Como peço a exclusão dos meus dados?',
    relevant: ['privacidade'],
    expected: 'privacidade@bemtevi.example',
  },
  {
    id: 'k6',
    question: 'Quando os pontos do programa de fidelidade expiram?',
    relevant: ['fidelidade'],
    expected: '12 meses sem nenhuma compra',
  },
  {
    id: 'k7',
    question: 'Em que horário o atendimento funciona no sábado?',
    relevant: ['atendimento'],
    expected: '9h às 13h',
  },
  {
    id: 'k8',
    question: 'Quanto custa o clube de assinatura e ele dá frete grátis?',
    relevant: ['assinatura', 'frete'],
    expected: 'R$ 29,90',
  },
];

/** Manual longo para o lab de chunking (estrutura com títulos e parágrafos). */
export const CHUNKING_TEXT = `Manual do Cliente Bem-Te-Vi

1. Trocas e devoluções
Você pode trocar ou devolver qualquer produto em até 30 dias corridos após o recebimento. O item deve estar sem uso e na embalagem original. A primeira troca não tem custo de frete.

Depois do prazo de 30 dias, só aceitamos troca por defeito de fabricação. Nesses casos, o cliente deve enviar fotos do produto pelo chat de atendimento.

2. Entrega e frete
O prazo de entrega é de 3 a 7 dias úteis para as capitais e de 7 a 12 dias úteis para o interior. Compras acima de R$ 199,00 têm frete grátis para todo o Brasil.

Você recebe o código de rastreio por e-mail assim que o pedido sai do centro de distribuição. Se o rastreio não atualizar em 48 horas, fale com o atendimento.

3. Garantia
Todos os produtos têm garantia legal de 90 dias. Eletrônicos têm garantia estendida de 12 meses diretamente com a loja. A garantia cobre defeitos de fabricação e não cobre quedas, contato com líquidos ou mau uso.

4. Pagamento
Aceitamos cartão de crédito em até 10 vezes sem juros, Pix e boleto bancário. No Pix há 5% de desconto no valor total. O boleto vence em 3 dias e o pedido só é separado depois da confirmação do pagamento.`;

export interface ChunkQuestion {
  id: string;
  question: string;
  /** trecho que o chunk recuperado precisa conter inteiro para a resposta estar completa */
  mustContain: string;
}
export const CHUNK_QUESTIONS: ChunkQuestion[] = [
  {
    id: 'c1',
    question: 'Qual o prazo de troca e quem paga o frete da primeira troca?',
    mustContain: 'A primeira troca não tem custo de frete',
  },
  {
    id: 'c2',
    question: 'Qual o prazo de entrega para o interior?',
    mustContain: '7 a 12 dias úteis para o interior',
  },
  {
    id: 'c3',
    question: 'O que a garantia estendida dos eletrônicos cobre?',
    mustContain: 'Eletrônicos têm garantia estendida de 12 meses',
  },
  {
    id: 'c4',
    question: 'Quanto é o desconto no Pix e quando vence o boleto?',
    mustContain: 'No Pix há 5% de desconto',
  },
];
