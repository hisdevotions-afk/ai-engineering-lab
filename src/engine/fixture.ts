import { buildCurriculum } from './curriculum';
import { cid, type Concept, type DiagnosticItem } from './types';

const item = (id: string): DiagnosticItem => ({
  id,
  prompt: id,
  kind: 'choice',
  correct: 'a',
  options: [
    { id: 'a', text: 'certa' },
    { id: 'b', text: 'errada', misconception: 'erro comum' },
  ],
});
export const mk = (id: string, prerequisites: string[] = []): Concept => ({
  id: cid(id),
  title: id.toUpperCase(),
  summary: id,
  prerequisites: prerequisites.map(cid),
  diagnostic: [item(`${id}-d1`), item(`${id}-d2`), item(`${id}-d3`)],
  lesson: [
    { kind: 'predict', prompt: 'prevê?', reveal: 'assim' },
    { kind: 'explain', markdown: 'explicação', altMarkdown: 'outro ângulo' },
    { kind: 'check', item: item(`${id}-c`) },
  ],
  practice: [
    { id: `${id}-p1`, context: 'x', differentContext: false, item: item(`${id}-p1i`) },
    { id: `${id}-p2`, context: 'y', differentContext: true, item: item(`${id}-p2i`) },
  ],
});
/** a → b → c ; a → d ; (c, d) → e */
export const fixtureCurriculum = () =>
  buildCurriculum([mk('a'), mk('b', ['a']), mk('c', ['b']), mk('d', ['a']), mk('e', ['c', 'd'])]);
