/**
 * Migrações de formato do save, em cadeia: v1 → v2 → v3...
 * Cada mudança no formato ganha uma função aqui e um save de exemplo em tests/fixtures.
 */
export const CURRENT_FORMAT_VERSION = 2;

/** Chave = versão de origem. A função devolve os dados na versão seguinte. */
export type MigrationTable = Record<number, (data: unknown) => unknown>;

export const migrations: MigrationTable = {
  /** v1 (E0) → v2 (E1): personagens ganham aparência, direção, caminho, ação visual e equipamento visível. */
  1: (data) => {
    const d = data as { world: { entities: Record<string, Record<string, unknown>>; [k: string]: unknown } };
    const entities: Record<string, unknown> = {};
    for (const [id, e] of Object.entries(d.world.entities)) {
      entities[id] = {
        ...e,
        kind: 'player',
        name: 'Viajante',
        archetypeId: null,
        path: [],
        facing: 'front',
        appearance: { ...V2_DEFAULT_APPEARANCE },
        weaponId: null,
        shieldId: null,
        action: null,
        wander: null,
        // A E0 andava em linha reta até o alvo; na E1 o alvo é refeito pelo jogador.
        target: null,
      };
    }
    return { ...d, world: { ...d.world, seed: 0, entities } };
  },
};

/** Cópia congelada da aparência padrão no momento da v2 (migrações não mudam depois de publicadas). */
const V2_DEFAULT_APPEARANCE = {
  bodyId: 'corpo.masculino',
  skinColorId: 'cor.pele_media',
  eyesId: 'olhos.oval',
  hairId: 'cabelo.topete',
  hairColorId: 'cor.cabelo_castanho',
  outfitId: 'visual.roupa_comum',
  clothColorId: 'cor.tecido_marrom',
  shoeColorId: 'cor.sapato_marrom',
} as const;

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
