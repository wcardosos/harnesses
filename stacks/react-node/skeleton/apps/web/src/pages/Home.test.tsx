import { render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Home } from './Home';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('mostra o status quando a API responde', async () => {
  const fetchMock = vi.fn(async () =>
    Response.json({ status: 'ok', database: 'ok' }),
  );
  vi.stubGlobal('fetch', fetchMock);

  render(<Home />);

  expect(await screen.findByText('API: ok · banco: ok')).toBeInTheDocument();
  const [request] = fetchMock.mock.lastCall as unknown as [Request];
  expect(new URL(request.url).pathname).toBe('/api/ping');
});

test('mostra erro quando a API falha', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('falhou', { status: 500 })),
  );

  render(<Home />);

  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 500');
});
