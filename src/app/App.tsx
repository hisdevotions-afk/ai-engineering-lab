import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { HomePage } from '@/features/learn/HomePage';
import { LessonPage } from '@/features/learn/LessonPage';
import { MeasurePage } from '@/features/learn/MeasurePage';
import { PlanPage } from '@/features/learn/PlanPage';
import { PracticePage } from '@/features/learn/PracticePage';
import { LabPage, LabsPage } from '@/features/labs/LabPages';
import { ConfigPage } from '@/llm/ConfigPage';
import { Layout } from './Layout';
import { Stub } from './Stub';

// xyflow é pesado: só carrega ao abrir o grafo
const GraphPage = lazy(() =>
  import('@/features/learn/GraphPage').then((m) => ({ default: m.GraphPage })),
);

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="aprender/medir" element={<MeasurePage />} />
          <Route path="aprender/plano" element={<PlanPage />} />
          <Route path="aprender/licao/:id" element={<LessonPage />} />
          <Route path="aprender/praticar" element={<PracticePage />} />
          <Route
            path="meu-grafo"
            element={
              <Suspense fallback={<p>Carregando grafo…</p>}>
                <GraphPage />
              </Suspense>
            }
          />
          <Route path="labs" element={<LabsPage />} />
          <Route path="labs/:labId" element={<LabPage />} />
          <Route path="config" element={<ConfigPage />} />
          <Route path="*" element={<Stub title="Página não encontrada" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
