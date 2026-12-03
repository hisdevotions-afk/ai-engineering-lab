import { describe, expect, it, vi } from 'vitest';
import { CONCEPTS } from '@/content';
import { validBundle } from '@/open/fixtures';
import { parseBundle, toConcepts } from '@/open/schema';
import { createRegistry, syncOpenConcepts } from './registry';

const ctx = {
  topic: 't',
  model: 'm',
  now: 1,
  audit: { status: 'clean' as const, notes: [] },
  core: CONCEPTS,
};
const fresh = () => {
  const p = parseBundle(validBundle(), new Set(CONCEPTS.map((c) => c.id)));
  if (!p.ok) throw new Error('fixture inválida');
  return toConcepts(p.value, ctx).concepts;
};
const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe('registro do currículo', () => {
  it('começa só com o núcleo e notifica ao receber conceitos', () => {
    const r = createRegistry(CONCEPTS, memory());
    const cb = vi.fn();
    r.subscribe(cb);
    const before = r.get();
    expect(before.concepts).toHaveLength(CONCEPTS.length);
    expect(r.merge(fresh())).toBe(true);
    expect(r.get()).not.toBe(before);
    expect(r.get().byId.has('ia-tema-meta' as never)).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it('persiste e recarrega em uma nova instância (leitura síncrona)', () => {
    const s = memory();
    createRegistry(CONCEPTS, s).merge(fresh());
    expect(
      createRegistry(CONCEPTS, s)
        .get()
        .byId.has('ia-base-do-tema' as never),
    ).toBe(true);
  });
  it('mesmo id substitui, não duplica', () => {
    const r = createRegistry(CONCEPTS, memory());
    r.merge(fresh());
    r.merge(fresh());
    expect(r.open()).toHaveLength(2);
  });
  it('lote que quebra a DAG é recusado e o estado anterior fica intacto', () => {
    const r = createRegistry(CONCEPTS, memory());
    r.merge(fresh());
    const before = r.get();
    const bad = fresh();
    bad[0]!.prerequisites = ['nao-existe' as never];
    const cb = vi.fn();
    r.subscribe(cb);
    expect(r.merge(bad)).toBe(false);
    expect(r.get()).toBe(before);
    expect(cb).not.toHaveBeenCalled();
  });
  it('cache corrompido ou inválido é descartado sem derrubar o app', () => {
    for (const raw of ['{lixo', '"x"', '[{"id":"ia-x","prerequisites":["nao-existe"]}]']) {
      const s = memory();
      s.setItem('ael-open-concepts', raw);
      expect(createRegistry(CONCEPTS, s).get().concepts).toHaveLength(CONCEPTS.length);
    }
  });
  it('conceito aberto não pode sobrescrever um do núcleo', () => {
    const r = createRegistry(CONCEPTS, memory());
    const hijack = { ...fresh()[0]!, id: CONCEPTS[0]!.id };
    r.merge([hijack]);
    expect(r.get().byId.get(CONCEPTS[0]!.id)).toBe(CONCEPTS[0]);
  });
});

describe('syncOpenConcepts', () => {
  it('tolera ausência de servidor (rede falha e resposta não-ok)', async () => {
    await expect(
      syncOpenConcepts((async () => Promise.reject(new Error('x'))) as typeof fetch),
    ).resolves.toBeUndefined();
    await expect(
      syncOpenConcepts((async () => new Response('', { status: 404 })) as typeof fetch),
    ).resolves.toBeUndefined();
  });
});
