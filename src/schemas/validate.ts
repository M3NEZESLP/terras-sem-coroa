import { z } from 'zod';
import { appearanceErrors } from '../core/appearance';
import { abilitySchema, appearanceSchema, archetypeSchema, classSchema, itemSchema, mapSchema, postureSchema, redirectsSchema, testCharSchema, tileSchema, type AppearanceContent, type ContentBundle } from './content';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  content: ContentBundle | null;
}

/**
 * Valida todo o conteúdo do jogo. Um build com erro de dados não é publicado:
 * este validador roda nos testes, e os testes bloqueiam a publicação.
 */
export interface RawContent {
  tiles: unknown;
  postures: unknown;
  maps: unknown[];
  redirects: unknown;
  appearance: unknown;
  items: unknown;
  archetypes: unknown;
  abilities: unknown;
  classes: unknown;
  testChars: unknown;
}

export function validateContent(raw: RawContent): ValidationResult {
  const errors: string[] = [];

  const parse = <T>(schema: z.ZodType<T>, value: unknown, where: string): T | null => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      errors.push(`${where} › ${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
    }
    return null;
  };

  const tiles = parse(z.array(tileSchema), raw.tiles, 'tiles.json') ?? [];
  const postures = parse(z.array(postureSchema), raw.postures, 'postures.json') ?? [];
  const maps = raw.maps.map((m, i) => parse(mapSchema, m, `maps[${i}]`)).filter((m) => m !== null);
  const redirects = parse(redirectsSchema, raw.redirects, 'redirects.json') ?? {};
  const appearance = parse(appearanceSchema, raw.appearance, 'appearance.json');
  const items = parse(z.array(itemSchema), raw.items, 'items.json') ?? [];
  const archetypes = parse(z.array(archetypeSchema), raw.archetypes, 'archetypes.json') ?? [];
  const abilities = parse(z.array(abilitySchema), raw.abilities, 'abilities.json') ?? [];
  const classes = parse(z.array(classSchema), raw.classes, 'classes.json') ?? [];
  const testChars = parse(z.array(testCharSchema), raw.testChars, 'testchars.json') ?? [];

  // IDs únicos em todo o jogo.
  const allIds = new Map<string, string>();
  const register = (id: string, where: string) => {
    const previous = allIds.get(id);
    if (previous) errors.push(`ID duplicado "${id}" em ${where} (já existe em ${previous})`);
    else allIds.set(id, where);
  };
  tiles.forEach((t) => register(t.id, 'tiles.json'));
  postures.forEach((p) => register(p.id, 'postures.json'));
  maps.forEach((m) => register(m.id, 'maps'));
  if (appearance) {
    for (const group of ['races', 'eyes', 'hair', 'headgear', 'insignias', 'colors'] as const) {
      for (const entry of appearance[group]) register(entry.id, `appearance.json › ${group}`);
    }
  }
  items.forEach((i) => register(i.id, 'items.json'));
  archetypes.forEach((a) => register(a.id, 'archetypes.json'));
  abilities.forEach((a) => register(a.id, 'abilities.json'));
  classes.forEach((c) => register(c.id, 'classes.json'));
  testChars.forEach((t) => register(t.id, 'testchars.json'));

  // Referências entre arquivos: só IDs que existem e combinações permitidas.
  if (appearance) {
    checkRaces(appearance, errors);
    checkArchetypes(archetypes, appearance, items, errors);
    const abilityIds = new Set(abilities.map((a) => a.id));
    for (const c of classes) {
      checkLoadout(c.id, c.armorId, c.weaponId, c.shieldId, items, errors);
      for (const id of c.abilities) if (!abilityIds.has(id)) errors.push(`${c.id}: habilidade "${id}" não existe`);
      if (c.selectable) {
        if (!c.attributes) errors.push(`${c.id}: classe de criação precisa de atributos`);
        else {
          const total = c.attributes.for + c.attributes.agi + c.attributes.vig + c.attributes.men;
          if (total !== 24) errors.push(`${c.id}: atributos somam ${total}, esperado 24 (TSC-MEC-04)`);
        }
        if (!c.armorId || !c.weaponId) errors.push(`${c.id}: classe de criação precisa de proteção e arma`);
      }
    }
    for (const t of testChars) {
      checkLoadout(t.id, t.armorId, t.weaponId, t.shieldId, items, errors);
      for (const id of t.abilities) if (!abilityIds.has(id)) errors.push(`${t.id}: habilidade "${id}" não existe`);
      for (const e of appearanceErrors(t.appearance, appearance)) errors.push(`${t.id}: aparência com ${e}`);
    }
  }

  // Mapas: largura uniforme e referências existentes.
  const tileIds = new Set(tiles.map((t) => t.id));
  for (const map of maps) {
    const width = map.rows[0]!.length;
    map.rows.forEach((row, y) => {
      if (row.length !== width) errors.push(`${map.id}: linha ${y} tem ${row.length} tiles, esperado ${width}`);
      for (const symbol of row) {
        if (!(symbol in map.legend)) errors.push(`${map.id}: símbolo "${symbol}" na linha ${y} não está na legenda`);
      }
    });
    for (const [symbol, tileId] of Object.entries(map.legend)) {
      if (!tileIds.has(tileId)) errors.push(`${map.id}: legenda "${symbol}" aponta para "${tileId}", que não existe`);
    }
  }

  // Redirecionamentos: o ID antigo foi aposentado e o novo existe.
  for (const [oldId, newId] of Object.entries(redirects)) {
    if (allIds.has(oldId)) errors.push(`redirects: "${oldId}" ainda existe; só IDs aposentados podem ser redirecionados`);
    if (!allIds.has(newId)) errors.push(`redirects: "${oldId}" aponta para "${newId}", que não existe`);
  }

  return {
    ok: errors.length === 0,
    errors,
    content: errors.length === 0 && appearance ? { tiles, postures, maps, redirects, appearance, items, archetypes, abilities, classes, testChars } : null,
  };
}

function checkRaces(appearance: AppearanceContent, errors: string[]): void {
  const skins = new Set(appearance.colors.filter((c) => c.group === 'pele').map((c) => c.id));
  for (const r of appearance.races) {
    if (r.heightMin > r.heightMax) errors.push(`${r.id}: altura mínima maior que a máxima`);
    for (const id of r.skins) if (!skins.has(id)) errors.push(`${r.id}: "${id}" não é uma cor de pele`);
  }
}

/** Proteção no tronco, arma na mão e escudo só com arma de uma mão. */
function checkLoadout(owner: string, armorId: string | null, weaponId: string | null, shieldId: string | null, items: ContentBundle['items'], errors: string[]): void {
  const byId = new Map(items.map((i) => [i.id, i]));
  if (armorId !== null && byId.get(armorId)?.slot !== 'tronco') errors.push(`${owner}: "${armorId}" não é uma proteção de tronco`);
  const weapon = weaponId === null ? undefined : byId.get(weaponId);
  if (weaponId !== null && weapon?.slot !== 'arma') errors.push(`${owner}: "${weaponId}" não é uma arma`);
  if (shieldId !== null && byId.get(shieldId)?.slot !== 'escudo') errors.push(`${owner}: "${shieldId}" não é um escudo`);
  if (shieldId !== null && weapon?.slot === 'arma' && weapon.hands === 2) errors.push(`${owner}: arma de duas mãos não pode ter escudo`);
}

function checkArchetypes(
  archetypes: ContentBundle['archetypes'],
  appearance: AppearanceContent,
  items: ContentBundle['items'],
  errors: string[],
): void {
  const cloth = new Set(appearance.colors.filter((c) => c.group === 'tecido').map((c) => c.id));
  const races = new Set(appearance.races.map((r) => r.id));
  const headgear = new Set(appearance.headgear.map((h) => h.id));
  const insignias = new Set(appearance.insignias.map((i) => i.id));
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const a of archetypes) {
    if (a.insigniaId !== null && !insignias.has(a.insigniaId)) errors.push(`${a.id}: insígnia "${a.insigniaId}" não existe`);
    const raceWeights = Object.entries(a.races);
    if (!raceWeights.some(([, w]) => w > 0)) errors.push(`${a.id}: precisa de pelo menos uma raça com peso`);
    for (const [id] of raceWeights) if (!races.has(id)) errors.push(`${a.id}: raça "${id}" não existe`);
    for (const id of a.armors) if (byId.get(id)?.slot !== 'tronco') errors.push(`${a.id}: "${id}" não é uma proteção de tronco`);
    for (const id of a.clothColors) if (!cloth.has(id)) errors.push(`${a.id}: "${id}" não é uma cor de tecido`);
    for (const h of a.headgear) {
      if (!headgear.has(h.id)) errors.push(`${a.id}: peça de cabeça "${h.id}" não existe`);
      for (const id of h.colors) if (!cloth.has(id)) errors.push(`${a.id}: "${id}" não é uma cor de tecido`);
    }
    for (const id of a.weapons) if (byId.get(id)?.slot !== 'arma') errors.push(`${a.id}: "${id}" não é uma arma`);
    for (const id of a.shields) if (byId.get(id)?.slot !== 'escudo') errors.push(`${a.id}: "${id}" não é um escudo`);
  }
}
