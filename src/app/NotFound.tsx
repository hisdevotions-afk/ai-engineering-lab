import { Link } from 'react-router-dom';
import { btn } from '@/features/learn/parts';

export function NotFound() {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="text-fg-muted">O endereço não existe ou mudou de lugar.</p>
      <Link to="/" className={btn}>
        Voltar ao início
      </Link>
    </section>
  );
}
