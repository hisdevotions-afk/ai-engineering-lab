import { describe, expect, it } from 'vitest';
import { CONCEPTS } from '@/content';
import { buildCurriculum } from '@/engine/curriculum';
import { validBundle, wireChoice, wireConcept } from './fixtures';
import { extractJson, parseBundle, shuffleChoice, toConcepts, type WireBundle } from './schema';

const known = new Set(CONCEPTS.map((c) => c.id as string));
const errorsOf = (b: unknown) => {
  const r = parseBundle(b, known);
  return r.ok ? [] : r.errors.join(' | ');
};
const mutate = (fn: (b: WireBundle) => void) => {
  const b = validBundle();
  fn(b);
  return b;
};

describe('parseBundle', () => {
  it('aceita um lote válido', () => {
    expect(parseBundle(validBundle(), known).ok).toBe(true);
  });
  it('recusa lote vazio, não-objeto e mais de 5 conceitos', () => {
    expect(errorsOf({})).toMatch(/1 a 5 conceitos/);
    expect(errorsOf(null)).toMatch(/1 a 5 conceitos/);
    expect(errorsOf({ concepts: Array(6).fill(wireConcept('a-b-c')) })).toMatch(/1 a 5/);
  });
  it('recusa id que não é slug e ids repetidos', () => {
    expect(errorsOf(mutate((b) => (b.concepts[0]!.id = 'Id Inválido')))).toMatch(/slug/);
    expect(errorsOf(mutate((b) => (b.concepts[1]!.id = 'base-do-tema')))).toMatch(/únicos/);
  });
  it('recusa pré-requisito inexistente, a si mesmo e aceita o do núcleo', () => {
    expect(errorsOf(mutate((b) => (b.concepts[1]!.prerequisites = ['nao-existe'])))).toMatch(
      /não existe/,
    );
    expect(errorsOf(mutate((b) => (b.concepts[1]!.prerequisites = ['tema-meta'])))).toMatch(
      /exigir a si mesmo/,
    );
    expect(
      parseBundle(
        mutate((b) => b.concepts[0]!.prerequisites.push('tokens-e-contexto')),
        known,
      ).ok,
    ).toBe(true);
  });
  it('recusa conceito fora do caminho do objetivo', () => {
    expect(errorsOf(mutate((b) => (b.concepts[1]!.prerequisites = [])))).toMatch(/fora do caminho/);
  });
  it('item de escolha: índice, opções repetidas, tamanho e explicação', () => {
    const bad = (fn: (c: ReturnType<typeof wireChoice>) => void) =>
      errorsOf(mutate((b) => fn(b.concepts[0]!.diagnostic[0]!)));
    expect(bad((c) => (c.correct = 7))).toMatch(/índice/);
    expect(bad((c) => (c.options[1] = c.options[0]!.toUpperCase()))).toMatch(/diferentes/);
    expect(bad((c) => (c.options = ['a', 'b']))).toMatch(/3 a 4 opções/);
    expect(bad((c) => (c.explanation = 'curta'))).toMatch(/explanation/);
    expect(bad((c) => (c.misconceptions = ['só uma']))).toMatch(/uma entrada por opção/);
  });
  it('denuncia a opção correta muito mais longa que as outras', () => {
    const msg = errorsOf(
      mutate((b) => {
        const c = b.concepts[0]!.diagnostic[0]!;
        c.options[0] = 'x'.repeat(120);
        c.options[1] = 'curta um';
        c.options[2] = 'curta dois';
      }),
    );
    expect(msg).toMatch(/se denuncia/);
  });
  it('diagnóstico: 3 a 4 itens, nível obrigatório e ao menos um ≥ 2', () => {
    expect(errorsOf(mutate((b) => (b.concepts[0]!.diagnostic.length = 2)))).toMatch(/3 a 4 itens/);
    expect(errorsOf(mutate((b) => (b.concepts[0]!.diagnostic[0]!.level = undefined)))).toMatch(
      /level/,
    );
    expect(
      errorsOf(mutate((b) => b.concepts[0]!.diagnostic.forEach((d) => (d.level = 1)))),
    ).toMatch(/nível 2 ou 3/);
  });
  it('lição: predict + pares explain/check, na ordem', () => {
    expect(errorsOf(mutate((b) => (b.concepts[0]!.lesson.length = 3)))).toMatch(/5 ou 7 passos/);
    expect(
      errorsOf(
        mutate((b) => {
          const l = b.concepts[0]!.lesson;
          [l[1], l[2]] = [l[2]!, l[1]!];
        }),
      ),
    ).toMatch(/deve ser "explain"/);
  });
  it('prática: 2 a 3 e ao menos um em contexto diferente', () => {
    expect(errorsOf(mutate((b) => (b.concepts[0]!.practice.length = 1)))).toMatch(
      /2 a 3 problemas/,
    );
    expect(
      errorsOf(mutate((b) => b.concepts[0]!.practice.forEach((p) => (p.differentContext = false)))),
    ).toMatch(/differentContext/);
  });
  it('junta todos os erros em uma só resposta (para o reparo do modelo)', () => {
    const r = parseBundle(
      mutate((b) => {
        b.concepts[0]!.title = '';
        b.concepts[0]!.diagnostic[0]!.correct = 9;
      }),
      known,
    );
    expect(!r.ok && r.errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe('extractJson', () => {
  it('lê JSON puro, com cerca de código e com prosa em volta', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('Segue:\n```json\n{"a":2}\n```\nFim')).toEqual({ a: 2 });
    expect(extractJson('Claro! {"a":3} espero ajudar')).toEqual({ a: 3 });
  });
  it('lança quando não há objeto', () => {
    expect(() => extractJson('sem json')).toThrow();
  });
});

describe('shuffleChoice', () => {
  it('é determinístico, preserva o gabarito e as concepções de cada opção', () => {
    const w = wireChoice('s');
    const a = shuffleChoice(w, 'id-1');
    expect(shuffleChoice(w, 'id-1')).toEqual(a);
    expect(a.options[a.correct]).toBe(w.options[0]);
    expect(a.misconceptions![a.correct]).toBeNull();
    for (const [i, text] of a.options.entries())
      expect(a.misconceptions![i]).toBe(w.misconceptions![w.options.indexOf(text)]);
  });
  it('não deixa a resposta certa sempre na mesma posição', () => {
    const w = wireChoice('s');
    const pos = new Set(
      Array.from({ length: 40 }, (_, i) => shuffleChoice(w, `item-${i}`).correct),
    );
    expect(pos.size).toBeGreaterThan(1);
  });
});

describe('toConcepts', () => {
  const ctx = {
    topic: 'tema',
    model: 'm',
    now: 1,
    audit: { status: 'clean' as const, notes: [] },
    core: CONCEPTS,
  };
  const parsed = () => {
    const r = parseBundle(validBundle(), known);
    if (!r.ok) throw new Error(r.errors.join());
    return r.value;
  };
  it('prefixa ids, atribui ids de item, liga a DAG e marca a origem', () => {
    const { concepts, goal } = toConcepts(parsed(), ctx);
    expect(goal).toBe('ia-tema-meta');
    expect(concepts[1]!.prerequisites).toEqual(['ia-base-do-tema']);
    expect(concepts[0]!.diagnostic.map((d) => d.id)).toEqual([
      'ia-base-do-tema-d1',
      'ia-base-do-tema-d2',
      'ia-base-do-tema-d3',
    ]);
    expect(concepts[0]!.origin).toMatchObject({ kind: 'open', topic: 'tema', model: 'm' });
    expect(concepts[0]!.diagnostic[0]!.level).toBe(3);
  });
  it('o resultado passa nas mesmas regras do currículo do app', () => {
    const { concepts } = toConcepts(parsed(), ctx);
    expect(() => buildCurriculum([...CONCEPTS, ...concepts])).not.toThrow();
    for (const c of concepts) {
      expect(c.lesson[0]!.kind).toBe('predict');
      for (const d of c.diagnostic)
        if (d.kind === 'choice') expect(d.options.map((o) => o.id)).toContain(d.correct);
    }
  });
  it('lança em ciclo entre conceitos do lote', () => {
    const b = parsed();
    b.concepts[0]!.prerequisites = ['tema-meta'];
    expect(() => toConcepts(b, ctx)).toThrow(/Ciclo/);
  });
});
