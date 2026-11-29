/**
 * Ferramentas de teste (botões de dados fictícios e contas de teste com senha trivial).
 *
 * Ligadas em desenvolvimento (__DEV__) ou num build feito com EXPO_PUBLIC_ENABLE_TEST_TOOLS=1
 * (ex.: o APK de teste gerado por `bun run android:apk:test`). O valor da variável é embutido
 * no momento do build; o app de produção deve ser gerado SEM ela.
 */
export const TEST_TOOLS_ENABLED =
  (typeof __DEV__ !== 'undefined' && __DEV__) ||
  process.env.EXPO_PUBLIC_ENABLE_TEST_TOOLS === '1';
