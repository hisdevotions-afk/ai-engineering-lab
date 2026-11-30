import { useMemo, useState } from 'react';
import { Badge, Callout, Segmented, Select, Slider } from '@/ui';
import { LabShell } from '@/ui/LabShell';
import { CORPUS } from '../core/corpus';
import type { Metric } from '../core/vec';
import { projectCorpus, search, type SearchMode } from '../core/vsearch';
import { GroupLegend, Scatter, type ScatterMarker, type ScatterPoint } from '../shared/Scatter';
import { useEmitState } from '../shared/useLabState';
import type { LabProps } from '../types';
import type { VectorSearchInitial, VectorSearchState } from './state';

const TOPICS = Object.keys(CORPUS.topics);
const byId = new Map(CORPUS.items.map((i) => [i.id, i]));
const METRIC_NAMES: Record<Metric, string> = {
  cosine: 'cosseno',
  dot: 'produto interno',
  euclidean: 'euclidiana',
};

export function VectorSearchLab({ task, onStateChange }: LabProps) {
  const init = (task?.initialState ?? {}) as VectorSearchInitial;
  const [query, setQuery] = useState(init.query ?? CORPUS.queries[0]!.text);
  const [metric, setMetric] = useState<Metric>(init.metric ?? 'cosine');
  const [k, setK] = useState(init.k ?? 3);
  const [mode, setMode] = useState<SearchMode>(init.mode ?? 'brute');
  const [normalized, setNormalized] = useState(true);
  const [nlist, setNlist] = useState(6);
  const [nprobe, setNprobe] = useState(1);

  const queryVector = useMemo(
    () =>
      CORPUS.queries.find((q) => q.text === query)?.vector ??
      CORPUS.items.find((i) => i.text === query)?.vector ??
      CORPUS.queries[0]!.vector,
    [query],
  );
  const probe = Math.min(nprobe, nlist);
  const outcome = useMemo(
    () => search({ queryVector, metric, k, mode, normalized, nlist, nprobe: probe }),
    [queryVector, metric, k, mode, normalized, nlist, probe],
  );
  const { pca, items } = useMemo(() => projectCorpus(normalized), [normalized]);

  useEmitState<VectorSearchState>(
    {
      query,
      metric,
      k,
      mode,
      results: outcome.results.map((r) => r.id),
      comparisons: outcome.comparisons,
      normalized,
      recallVsExact: outcome.recallVsExact,
    },
    onStateChange,
  );

  const rank = new Map(outcome.results.map((r, i) => [r.id, i + 1]));
  const probed = new Set(outcome.probedClusters);
  const points: ScatterPoint[] = items.map((it, i) => {
    const cluster = outcome.assignment.get(it.id);
    const visited = mode === 'brute' || (cluster !== undefined && probed.has(cluster));
    return {
      id: it.id,
      x: pca.points[i]![0],
      y: pca.points[i]![1],
      group:
        mode === 'ivf' && cluster !== undefined ? cluster : TOPICS.indexOf(byId.get(it.id)!.topic),
      label: `${byId.get(it.id)!.text}${cluster !== undefined ? ` (cluster ${cluster + 1})` : ''}`,
      state: rank.has(it.id) ? 'neighbor' : visited ? 'normal' : 'dim',
      rank: rank.get(it.id),
    };
  });
  const qp = pca.project(queryVector);
  const markers: ScatterMarker[] = [
    { id: 'q', x: qp[0], y: qp[1], kind: 'query', label: `Consulta: ${query}` },
  ];
  if (mode === 'ivf') {
    // posição de cada centróide: média 2D dos pontos do cluster
    for (let c = 0; c < nlist; c++) {
      const mem = points.filter((p) => outcome.assignment.get(p.id) === c);
      if (!mem.length) continue;
      markers.push({
        id: `c${c}`,
        x: mem.reduce((s, p) => s + p.x, 0) / mem.length,
        y: mem.reduce((s, p) => s + p.y, 0) / mem.length,
        kind: 'centroid',
        label: `Centróide do cluster ${c + 1}${probed.has(c) ? ' (visitado)' : ''}`,
      });
    }
  }
  const saved = 1 - outcome.comparisons / CORPUS.items.length;

  return (
    <LabShell
      taskInstruction={task?.instruction}
      intro={
        <>
          <strong>Busca vetorial</strong> acha os <em>k</em> vetores mais parecidos com a consulta.
          O jeito exato (<em>brute-force</em>) compara com todos. Em bases enormes isso é lento,
          então o <strong>IVF</strong> divide os vetores em clusters e só olha os mais próximos da
          consulta: menos comparações, com risco de perder algum vizinho.
        </>
      }
      controls={
        <>
          <Select label="Consulta" value={query} onChange={(e) => setQuery(e.target.value)}>
            <optgroup label="Consultas prontas">
              {CORPUS.queries.map((q) => (
                <option key={q.id} value={q.text}>
                  {q.text}
                </option>
              ))}
            </optgroup>
            <optgroup label="Frases do corpus">
              {CORPUS.items.map((i) => (
                <option key={i.id} value={i.text}>
                  {i.text}
                </option>
              ))}
            </optgroup>
          </Select>
          <Segmented
            label="Métrica"
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'cosine', label: 'Cosseno' },
              { value: 'dot', label: 'Prod. interno' },
              { value: 'euclidean', label: 'Euclidiana' },
            ]}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={normalized}
              onChange={(e) => setNormalized(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
            Vetores normalizados (tamanho 1)
          </label>
          <Slider label="k (quantos vizinhos)" value={k} min={1} max={10} onChange={setK} />
          <Segmented
            label="Algoritmo"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'brute', label: 'Exato (brute-force)' },
              { value: 'ivf', label: 'Aproximado (IVF)' },
            ]}
          />
          {mode === 'ivf' && (
            <>
              <Slider
                label="Clusters (nlist)"
                value={nlist}
                min={2}
                max={10}
                onChange={(v) => {
                  setNlist(v);
                  setNprobe((p) => Math.min(p, v));
                }}
              />
              <Slider
                label="Clusters visitados (nprobe)"
                value={probe}
                min={1}
                max={nlist}
                onChange={setNprobe}
                hint="Mais clusters = mais exato e mais lento."
              />
            </>
          )}
        </>
      }
      visual={
        <>
          <Scatter
            ariaLabel={`Mapa 2D do corpus; estrela = consulta; números = ranking dos ${k} vizinhos`}
            points={points}
            markers={markers}
            links={outcome.results.map((r) => ({ from: 'q', to: r.id }))}
          />
          <GroupLegend
            groups={
              mode === 'ivf'
                ? Array.from({ length: nlist }, (_, i) => `Cluster ${i + 1}`)
                : TOPICS.map((t) => CORPUS.topics[t]!)
            }
          />
          {mode === 'ivf' && (
            <p className="mt-1 text-xs text-fg-muted">
              ✕ = centro do cluster. Pontos esmaecidos estão em clusters que a busca não visitou.
            </p>
          )}
        </>
      }
      reading={
        <>
          <p>
            <strong>{outcome.comparisons}</strong> comparações de vetor{' '}
            {mode === 'ivf' ? (
              <>
                ({nlist} centróides + {outcome.comparisons - nlist} candidatos) —{' '}
                <strong>{Math.round(saved * 100)}% menos</strong> que as {CORPUS.items.length} do
                exato.{' '}
                <Badge state={outcome.recallVsExact === 1 ? 'ok' : 'warn'}>
                  {outcome.recallVsExact === 1
                    ? 'Achou o mesmo top-k do exato'
                    : `Achou ${Math.round(outcome.recallVsExact * 100)}% do top-k exato`}
                </Badge>
              </>
            ) : (
              <>(todas as {CORPUS.items.length}).</>
            )}
          </p>
          <ol className="mt-2 list-decimal pl-6">
            {outcome.results.map((r) => (
              <li key={r.id}>
                {byId.get(r.id)!.text}{' '}
                <span className="font-mono text-xs text-fg-muted">
                  {METRIC_NAMES[metric]}: {r.score.toFixed(3)}
                </span>
              </li>
            ))}
          </ol>
          {metric === 'dot' && normalized && (
            <Callout kind="tip" title="Cosseno = produto interno aqui" className="mt-3">
              Com vetores de tamanho 1, produto interno e cosseno dão o mesmo ranking. Desmarque
              “normalizados” para ver o produto interno favorecer vetores longos.
            </Callout>
          )}
          {metric === 'dot' && !normalized && (
            <Callout kind="warning" className="mt-3">
              O produto interno premia vetores de tamanho grande, mesmo que apontem numa direção
              menos parecida. O cosseno só olha a direção.
            </Callout>
          )}
          {metric === 'euclidean' && (
            <Callout kind="concept" title="Distância" className="mt-3">
              Na euclidiana, quanto <em>menor</em> a distância, mais parecido. Mostramos o valor
              negativo para que “maior = melhor” em todas as métricas.
            </Callout>
          )}
        </>
      }
    />
  );
}
