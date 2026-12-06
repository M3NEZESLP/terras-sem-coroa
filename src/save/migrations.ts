/**
 * Migrações de formato do save, em cadeia: v1 → v2 → v3...
 * Cada mudança no formato ganha uma função aqui e um save de exemplo em tests/fixtures.
 */
export const CURRENT_FORMAT_VERSION = 3;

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

  /**
   * v2 (E1) → v3 (E2, TSC-MEC-03-C item 6): personagens novos (raça, classe de origem,
   * proteção visível no tronco, atributos, habilidades, inventário).
   * - Raça Humano e classe de origem "Desconhecida".
   * - Nada de atributos, equipamentos ou habilidades novos para o jogador.
   * - A aparência antiga é recuperada (pele, olhos, cabelo, cores) no que ainda existe.
   * - NPCs vestem a proteção que a roupa antiga deles mostrava.
   */
  2: (data) => {
    const d = data as { world: { entities: Record<string, Record<string, unknown>>; [k: string]: unknown } };
    const entities: Record<string, unknown> = {};
    for (const [id, e] of Object.entries(d.world.entities)) {
      const old = (e.appearance ?? {}) as Record<string, string | null>;
      const keep = (value: string | null | undefined, allowed: readonly string[], fallback: string) =>
        value && allowed.includes(value) ? value : fallback;
      const { appearance: _a, ...rest } = e;
      entities[id] = {
        ...rest,
        appearance: {
          raceId: 'raca.humano',
          skinColorId: keep(old.skinColorId, V3_HUMAN_SKINS, 'cor.pele_media'),
          eyesId: keep(old.eyesId, V3_EYES, 'olhos.oval'),
          hairId: old.hairId === null ? null : keep(old.hairId, V3_HAIR, 'cabelo.topete'),
          hairColorId: keep(old.hairColorId, V3_HAIR_COLORS, 'cor.cabelo_castanho'),
          clothColorId: keep(old.clothColorId, V3_CLOTH, 'cor.tecido_marrom'),
          headgearId: null,
          headgearColorId: null,
          insigniaId: null,
        },
        armorId: e.kind === 'npc' ? (V3_OUTFIT_TO_ARMOR[String(old.outfitId)] ?? 'roupa.comum') : null,
        originClassId: e.kind === 'player' ? 'classe.desconhecida' : null,
        attributes: null,
        hp: null,
        mana: null,
        abilities: { known: [], equipped: [null, null, null] },
        inventory: [],
      };
    }
    return { ...d, world: { ...d.world, entities, scenario: 'normal' } };
  },
};

/** Listas congeladas no momento da v3 (migrações não mudam depois de publicadas). */
const V3_HUMAN_SKINS = ['cor.pele_clara', 'cor.pele_media', 'cor.pele_morena', 'cor.pele_escura'] as const;
const V3_EYES = ['olhos.redondo', 'olhos.oval', 'olhos.amendoado', 'olhos.calmo', 'olhos.firme'] as const;
const V3_HAIR = ['cabelo.topete', 'cabelo.baguncado', 'cabelo.franja', 'cabelo.coque', 'cabelo.longo'] as const;
const V3_HAIR_COLORS = ['cor.cabelo_preto', 'cor.cabelo_castanho', 'cor.cabelo_ruivo', 'cor.cabelo_loiro', 'cor.cabelo_grisalho'] as const;
const V3_CLOTH = ['cor.tecido_marrom', 'cor.tecido_verde', 'cor.tecido_azul', 'cor.tecido_vermelho', 'cor.tecido_cinza', 'cor.tecido_creme', 'cor.tecido_escuro'] as const;
const V3_OUTFIT_TO_ARMOR: Record<string, string> = {
  'visual.roupa_comum': 'roupa.comum',
  'visual.roupa_campones': 'roupa.comum',
  'visual.saqueador': 'roupa.comum',
  'visual.roupa_viajante': 'armadura.couro',
  'visual.roupa_cacador': 'armadura.couro',
  'visual.bandido': 'armadura.couro_desgastado',
  'visual.guarda': 'armadura.malha',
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
