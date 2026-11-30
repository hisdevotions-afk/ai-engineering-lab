import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { Stub } from './Stub';
import { LabsPage, LabPage } from '@/features/labs/LabPages';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Stub title="AI Engineering Lab" />} />
          <Route path="aprender/medir" element={<Stub title="Medir" />} />
          <Route path="aprender/plano" element={<Stub title="Plano" />} />
          <Route path="aprender/licao/:id" element={<Stub title="Lição" />} />
          <Route path="aprender/praticar" element={<Stub title="Praticar" />} />
          <Route path="meu-grafo" element={<Stub title="Meu grafo" />} />
          <Route path="labs" element={<LabsPage />} />
          <Route path="labs/:labId" element={<LabPage />} />
          <Route path="config" element={<Stub title="Configurar LLM" />} />
          <Route path="*" element={<Stub title="Página não encontrada" />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
