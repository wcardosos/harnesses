import { createRequire } from 'node:module';
import { cruise, type IConfiguration } from 'dependency-cruiser';
import { expect, test } from 'vitest';

const config = createRequire(import.meta.url)(
  '../.dependency-cruiser.cjs',
) as IConfiguration;

// Garante que a regra de módulos continua pegando a violação da fixture
// (sem isto, um erro de regex deixaria o `pnpm lint` passando sempre).
test('no-cross-module-internals pega import de interno de outro módulo', async () => {
  const { output } = await cruise(['test/fixtures/depcruise'], {
    ...config.options,
    validate: true,
    ruleSet: { forbidden: config.forbidden },
  });
  if (typeof output === 'string') throw new Error('saída inesperada');

  const violations = output.summary.violations.filter(
    (v) => v.rule.name === 'no-cross-module-internals',
  );
  expect(violations.length).toBeGreaterThanOrEqual(1);
});
