/**
 * Migrações de formato do save, em cadeia: v1 → v2 → v3...
 * Cada mudança no formato ganha uma função aqui e um save de exemplo em tests/fixtures.
 */
export const CURRENT_FORMAT_VERSION = 1;

/** Chave = versão de origem. A função devolve os dados na versão seguinte. */
export type MigrationTable = Record<number, (data: unknown) => unknown>;

export const migrations: MigrationTable = {
  // Exemplo futuro: 1: (data) => ({ ...data, novoCampo: valorPadrao }),
};

export function migrate(data: unknown, fromVersion: number, toVersion: number, table: MigrationTable = migrations): unknown {
  if (fromVersion > toVersion) {
    throw new Error(`save feito por uma versão mais nova do jogo (formato ${fromVersion}, este jogo lê até ${toVersion})`);
  }
  let current = data;
  for (let v = fromVersion; v < toVersion; v++) {
    const step = table[v];
    if (!step) throw new Error(`sem migração do formato ${v} para ${v + 1}`);
    current = step(current);
  }
  return current;
}
