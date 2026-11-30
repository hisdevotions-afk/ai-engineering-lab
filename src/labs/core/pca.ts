import type { Vec } from './vec';

export interface Pca2D {
  mean: number[];
  components: [number[], number[]];
  /** Projeta um vetor (do mesmo espaço) em 2D. */
  project: (v: Vec) => [number, number];
  points: [number, number][];
}

/** PCA para 2 componentes via iteração de potência com deflação. Determinística. */
export function pca2d(data: readonly Vec[], iterations = 80): Pca2D {
  const n = data.length;
  const d = data[0]?.length ?? 0;
  const mean = new Array<number>(d).fill(0);
  for (const row of data) for (let j = 0; j < d; j++) mean[j]! += (row[j] ?? 0) / n;
  const X = data.map((row) => row.map((x, j) => x - mean[j]!));

  const components: number[][] = [];
  for (let c = 0; c < 2; c++) {
    // vetor inicial determinístico e não degenerado
    let v = Array.from({ length: d }, (_, j) => Math.sin((j + 1) * (c + 1.37)));
    for (let it = 0; it < iterations; it++) {
      const w = new Array<number>(d).fill(0);
      for (const row of X) {
        let p = 0;
        for (let j = 0; j < d; j++) p += row[j]! * v[j]!;
        for (let j = 0; j < d; j++) w[j]! += p * row[j]!;
      }
      // deflação: remove componentes já encontrados
      for (const prev of components) {
        let p = 0;
        for (let j = 0; j < d; j++) p += w[j]! * prev[j]!;
        for (let j = 0; j < d; j++) w[j]! -= p * prev[j]!;
      }
      const nn = Math.sqrt(w.reduce((s, x) => s + x * x, 0)) || 1;
      v = w.map((x) => x / nn);
    }
    components.push(v);
  }
  const [c1, c2] = components as [number[], number[]];
  const project = (vec: Vec): [number, number] => {
    let a = 0;
    let b = 0;
    for (let j = 0; j < d; j++) {
      const x = (vec[j] ?? 0) - mean[j]!;
      a += x * c1[j]!;
      b += x * c2[j]!;
    }
    return [a, b];
  };
  return { mean, components: [c1, c2], project, points: data.map(project) };
}
