// Padrões apontam para o Postgres de uso humano (`harness-postgres start`).
// Sobrescreva em `.env` na raiz do monorepo (veja `.env.example`).
export const DEFAULT_DATABASE_URL = 'postgres://postgres@localhost:5432/app';

export function databaseUrl(): string {
  return process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
}

export function port(): number {
  return Number(process.env.PORT ?? 3000);
}
