import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from './backup';

describe('backup', () => {
  it('exporta só chaves ael-*, nunca a de configurações (chave de API)', () => {
    const b = buildBackup({
      'ael-learner': '{"a":1}',
      'ael-settings': '{"llm":{"apiKey":"sk-segredo"}}',
      outra: 'x',
    });
    expect(Object.keys(b.data)).toEqual(['ael-learner']);
    expect(JSON.stringify(b)).not.toContain('sk-segredo');
  });

  it('round-trip', () => {
    const b = buildBackup({ 'ael-learner': '{"a":1}' });
    expect(parseBackup(JSON.stringify(b))).toEqual({ 'ael-learner': '{"a":1}' });
  });

  it('rejeita lixo, outro app e chaves estranhas ou de configurações', () => {
    expect(() => parseBackup('não é json')).toThrow();
    expect(() => parseBackup('{"app":"outro"}')).toThrow();
    const evil = {
      app: 'ai-engineering-lab',
      version: 1,
      data: { 'ael-settings': 'x', foo: 'y', 'ael-learner': 3 },
    };
    expect(() => parseBackup(JSON.stringify(evil))).toThrow('não tem dados');
  });
});
