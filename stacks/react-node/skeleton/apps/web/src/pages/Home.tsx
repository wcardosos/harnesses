import { useEffect, useState } from 'react';
import { api } from '../api/client';

type State =
  | { kind: 'loading' }
  | { kind: 'ok'; status: string; database: string }
  | { kind: 'error'; message: string };

export function Home() {
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    api
      .GET('/ping')
      .then(({ data, response }) => {
        if (!active) return;
        if (data) setState({ kind: 'ok', ...data });
        else setState({ kind: 'error', message: `HTTP ${response.status}` });
      })
      .catch((err: unknown) => {
        if (active) setState({ kind: 'error', message: String(err) });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <h1>skeleton-react-node</h1>
      {state.kind === 'loading' && <p>Consultando a API…</p>}
      {state.kind === 'ok' && (
        <p>
          API: {state.status} · banco: {state.database}
        </p>
      )}
      {state.kind === 'error' && (
        <p role="alert">Falha ao consultar a API: {state.message}</p>
      )}
    </main>
  );
}
