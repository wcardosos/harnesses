import type { paths } from '@app/contract';
import createClient from 'openapi-fetch';

// Os paths gerados não incluem o `servers: [{url: /api}]` do contrato
// ('/ping', não '/api/ping'); por isso o prefixo vai no baseUrl. Em dev, o
// Vite faz proxy de /api para o backend (porta 3000). A origem explícita
// deixa a URL absoluta, que o Request do Node (testes) exige.
export const api = createClient<paths>({
  baseUrl: `${globalThis.location.origin}/api`,
  // Resolve o fetch global a cada chamada (permite vi.stubGlobal nos testes).
  fetch: (request) => globalThis.fetch(request),
});
