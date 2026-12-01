// Gera src/labs/core/data/corpus.json com vetores REAIS (Xenova/paraphrase-multilingual-MiniLM-L12-v2, 384 dims).
// Uso (em uma pasta temporária com `npm i @huggingface/transformers`): node gen-embeddings.mjs <scripts/corpus.json> <saída.json>
// Não é dependência do projeto: o app roda offline com o JSON já gerado.
import { pipeline } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
const [src, out] = process.argv.slice(2);
const c = JSON.parse(readFileSync(src, 'utf8'));
const p = await pipeline('feature-extraction', 'Xenova/paraphrase-multilingual-MiniLM-L12-v2');
const embed = async (texts) => {
  const t = await p(texts, { pooling: 'mean', normalize: true });
  return t.tolist().map((v) => v.map((x) => Math.round(x * 1000) / 1000));
};
const sv = await embed(c.sentences.map((s) => s[1]));
const qv = await embed(c.queries.map((s) => s[1]));
writeFileSync(
  out,
  JSON.stringify({
    version: 1,
    model: 'paraphrase-multilingual-MiniLM-L12-v2',
    dims: 384,
    topics: c.topics,
    items: c.sentences.map(([topic, text], i) => ({
      id: `s${String(i + 1).padStart(2, '0')}`,
      topic,
      text,
      vector: sv[i],
    })),
    queries: c.queries.map(([id, text], i) => ({ id, text, vector: qv[i] })),
  }),
);
