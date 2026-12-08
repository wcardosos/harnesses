import { buildApp } from './app.js';
import { databaseUrl, port } from './config.js';

// Não roda migrations: use `pnpm db:migrate`.
const app = await buildApp({ databaseUrl: databaseUrl(), logger: true });
await app.listen({ port: port(), host: '0.0.0.0' });
