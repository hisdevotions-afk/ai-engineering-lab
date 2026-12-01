import { useMemo, useState } from 'react';
import { Badge, Callout, Segmented, Select, TextField } from '@/ui';
import { LabShell } from '@/ui/LabShell';
import { CORPUS } from '../core/corpus';
import { embedText, getSpace, nearestInCorpus, type EmbeddingModel } from '../core/spaces';
import { GroupLegend, Scatter, type ScatterPoint } from '../shared/Scatter';
import { useEmitState } from '../shared/useLabState';
import type { LabProps } from '../types';
import type { EmbeddingsInitial, EmbeddingsState } from './state';

const TOPICS = Object.keys(CORPUS.topics);
const topicIndex = (t: string) => Math.max(0, TOPICS.indexOf(t));
const byId = new Map(CORPUS.items.map((i) => [i.id, i]));

export function EmbeddingsLab({ task, onStateChange }: LabProps) {
  const init = (task?.initialState ?? {}) as EmbeddingsInitial;
  const [model, setModel] = useState<EmbeddingModel>(init.model ?? 'real');
  // como exercício do agente, começa vazio: o aluno precisa digitar ou escolher uma frase
  const [text, setText] = useState(init.text ?? (task ? '' : CORPUS.queries[0]!.text));
  const [switched, setSwitched] = useState(false);
  const type = (value: string) => {
    setText(value);
    // o modelo real só tem vetores para as frases prontas: frase nova → modelo didático
    if (model === 'real' && value.trim() && !CORPUS.queries.some((q) => q.text === value)) {
      setModel('didatico');
      setSwitched(true);
    }
  };

  const space = useMemo(() => getSpace(model), [model]);
  const vector = embedText(model, text);
  const nearest = useMemo(() => nearestInCorpus(model, text, 5), [model, text]);
  const queryPoint = vector ? space.pca.project(vector) : null;
  const other: EmbeddingModel = model === 'real' ? 'didatico' : 'real';
  const otherNearest = useMemo(() => nearestInCorpus(other, text, 3), [other, text]);

  useEmitState<EmbeddingsState>({ text, nearest: nearest.map((n) => n.id), model }, onStateChange);

  const nearestIds = new Map(nearest.map((n, i) => [n.id, i + 1]));
  const points: ScatterPoint[] = CORPUS.items.map((it, i) => ({
    id: it.id,
    x: space.pca.points[i]![0],
    y: space.pca.points[i]![1],
    group: topicIndex(it.topic),
    label: `${CORPUS.topics[it.topic]}: ${it.text}`,
    state: nearestIds.has(it.id) ? 'neighbor' : 'normal',
    rank: nearestIds.get(it.id),
  }));

  return (
    <LabShell
      taskInstruction={task?.instruction}
      intro={
        <>
          Um <strong>embedding</strong> transforma uma frase em uma lista de números (um vetor).
          Frases com sentido parecido ficam <em>perto</em> uma da outra. Aqui os vetores de 384
          números foram achatados em 2 dimensões (PCA) para você enxergar. A estrela é a sua frase;
          os números mostram os 5 vizinhos mais próximos.
        </>
      }
      controls={
        <>
          <Segmented
            label="Modelo de embedding"
            value={model}
            onChange={(m) => {
              setModel(m);
              setSwitched(false);
            }}
            options={[
              {
                value: 'real',
                label: 'Real (MiniLM)',
                hint: 'Modelo neural multilíngue, vetores pré-computados',
              },
              {
                value: 'didatico',
                label: 'Didático',
                hint: 'Hashing de n-gramas: só vê pedaços de palavras',
              },
            ]}
          />
          <Select
            label="Frase pronta"
            value={CORPUS.queries.some((q) => q.text === text) ? text : ''}
            onChange={(e) => e.target.value && setText(e.target.value)}
          >
            <option value="">— escolha ou digite —</option>
            {CORPUS.queries.map((q) => (
              <option key={q.id} value={q.text}>
                {q.text}
              </option>
            ))}
          </Select>
          <TextField
            label="Ou digite uma frase"
            value={text}
            onChange={(e) => type(e.target.value)}
            hint={
              model === 'real'
                ? 'Frases novas usam o modelo didático (não há rede neural no navegador).'
                : 'O modelo didático aceita qualquer texto.'
            }
          />
        </>
      }
      visual={
        <>
          <Scatter
            ariaLabel="Mapa 2D do corpus de 60 frases agrupadas por tema; a estrela é a sua frase"
            points={points}
            markers={
              queryPoint
                ? [
                    {
                      id: 'q',
                      x: queryPoint[0],
                      y: queryPoint[1],
                      kind: 'query',
                      label: `Sua frase: ${text}`,
                    },
                  ]
                : []
            }
            links={queryPoint ? nearest.map((n) => ({ from: 'q', to: n.id })) : []}
          />
          <GroupLegend groups={TOPICS.map((t) => CORPUS.topics[t]!)} />
        </>
      }
      reading={
        <>
          {switched && model === 'didatico' && (
            <Callout kind="tip" title="Mudei para o modelo didático" className="mb-3">
              O modelo real só tem vetores para as frases prontas, então sua frase usa o modelo
              didático. Para ver o real, escolha uma frase pronta.
            </Callout>
          )}
          {!vector && text.trim() && (
            <Callout kind="warning" title="Sem vetor para esta frase">
              O modelo real só tem vetores para as frases prontas. Escolha uma na lista ou troque
              para o modelo didático.
            </Callout>
          )}
          {vector && (
            <>
              <p>
                <strong>Os 5 vizinhos mais próximos</strong> (
                {model === 'real' ? 'modelo real' : 'modelo didático'}, similaridade de cosseno):
              </p>
              <ol className="mt-2 list-decimal pl-6">
                {nearest.map((n) => {
                  const it = byId.get(n.id)!;
                  return (
                    <li key={n.id}>
                      {it.text} <Badge state="info">{CORPUS.topics[it.topic]}</Badge>{' '}
                      <span className="font-mono text-xs text-fg-muted">{n.score.toFixed(2)}</span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-3 text-fg-muted">
                No outro modelo ({other === 'real' ? 'real' : 'didático'}):{' '}
                {otherNearest.length
                  ? otherNearest.map((n) => `“${byId.get(n.id)!.text}”`).join('; ')
                  : 'indisponível para esta frase.'}
              </p>
            </>
          )}
          {model === 'didatico' && (
            <Callout kind="warning" title="O modelo didático é inferior ao real" className="mt-3">
              Ele só compara pedaços de palavras: “bolo” e “massa” só se aproximam se aparecerem
              escritos nas frases. O modelo real aprendeu o sentido com milhões de textos e acha
              vizinhos sem nenhuma palavra em comum. Troque de modelo e compare.
            </Callout>
          )}
        </>
      }
    />
  );
}
