// Servidor local do AI Engineering Lab: o app roda na máquina do aluno, só em 127.0.0.1.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

const port = Number(process.env.AEL_PORT ?? 4173);
const dataDir = process.env.AEL_DATA_DIR ?? fileURLToPath(new URL('../data', import.meta.url));
const distDir = fileURLToPath(new URL('../dist', import.meta.url));

createServer(createApp({ dataDir, distDir })).listen(port, '127.0.0.1', () => {
  console.log(`AI Engineering Lab em http://localhost:${port}  (dados em ${dataDir})`);
});
