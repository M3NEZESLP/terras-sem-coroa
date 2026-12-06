import type { AppearanceContent, ArchetypeDef, ItemDef } from '../schemas/content';
import { Rng, seedRng } from './rng';
import type { Appearance } from './world';

/** O que o personagem leva equipado (o tronco aparece no corpo). */
export interface Loadout {
  armorId: string | null;
  weaponId: string | null;
  shieldId: string | null;
}

/** Semente própria da aparência de cada NPC: não usa nem altera o sorteio de combate. */
export function appearanceSeed(worldSeed: number, index: number): number {
  let h = (worldSeed ^ 0x5bd1e995) >>> 0;
  h = Math.imul(h ^ (index + 0x27d4eb2f), 0x85ebca6b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng.next() * list.length)]!;

/** Sorteio com pesos, em ordem estável de chaves (mesma semente = mesmo resultado). */
function weighted(rng: Rng, weights: Record<string, number>): string {
  const entries = Object.entries(weights).filter(([, w]) => w > 0).sort(([a], [b]) => (a < b ? -1 : 1));
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let q = rng.next() * total;
  for (const [id, w] of entries) {
    q -= w;
    if (q < 0) return id;
  }
  return entries[entries.length - 1]![0];
}

/**
 * Sorteia aparência e equipamento de um NPC conforme o tipo (TSC-MEC-03-C, TSC-DIR-03).
 * Mesmo arquétipo + mesma semente = mesmo resultado, sempre.
 */
export function generateNpc(seed: number, archetype: ArchetypeDef, content: AppearanceContent, items: ItemDef[]): { appearance: Appearance; loadout: Loadout } {
  const rng = new Rng(seedRng(seed));
  const colors = (group: string) => content.colors.filter((c) => c.group === group).map((c) => c.id);
  const raceId = weighted(rng, archetype.races);
  const race = content.races.find((r) => r.id === raceId)!;
  const appearance: Appearance = {
    raceId,
    skinColorId: pick(rng, race.skins),
    eyesId: pick(rng, content.eyes).id,
    hairId: rng.chance(8) ? null : pick(rng, content.hair).id,
    hairColorId: pick(rng, colors('cabelo')),
    clothColorId: pick(rng, archetype.clothColors),
    headgearId: null,
    headgearColorId: null,
    insigniaId: archetype.insigniaId,
  };
  for (const h of archetype.headgear) {
    if (rng.chance(h.chance)) {
      appearance.headgearId = h.id;
      appearance.headgearColorId = pick(rng, h.colors);
      break;
    }
  }
  const loadout: Loadout = { armorId: pick(rng, archetype.armors), weaponId: null, shieldId: null };
  if (archetype.weapons.length > 0 && rng.chance(archetype.weaponChance)) loadout.weaponId = pick(rng, archetype.weapons);
  const weapon = items.find((i) => i.id === loadout.weaponId);
  const oneHanded = !weapon || (weapon.slot === 'arma' && weapon.hands === 1);
  if (archetype.shields.length > 0 && oneHanded && rng.chance(archetype.shieldChance)) loadout.shieldId = pick(rng, archetype.shields);
  return { appearance, loadout };
}

/** Confere se uma aparência só usa IDs que existem e combinam (ex.: pele da raça certa). */
export function appearanceErrors(a: Appearance, content: AppearanceContent): string[] {
  const errors: string[] = [];
  const has = (list: { id: string }[], id: string) => list.some((e) => e.id === id);
  const color = (group: string, id: string) => content.colors.some((c) => c.group === group && c.id === id);
  const race = content.races.find((r) => r.id === a.raceId);
  if (!race) errors.push(`raça "${a.raceId}"`);
  else if (!race.skins.includes(a.skinColorId)) errors.push(`pele "${a.skinColorId}" fora da raça`);
  if (!has(content.eyes, a.eyesId)) errors.push(`olhos "${a.eyesId}"`);
  if (a.hairId !== null && !has(content.hair, a.hairId)) errors.push(`cabelo "${a.hairId}"`);
  if (!color('cabelo', a.hairColorId)) errors.push(`cor do cabelo "${a.hairColorId}"`);
  if (!color('tecido', a.clothColorId)) errors.push(`cor do tecido "${a.clothColorId}"`);
  if (a.headgearId !== null && !has(content.headgear, a.headgearId)) errors.push(`peça de cabeça "${a.headgearId}"`);
  if (a.headgearColorId !== null && !color('tecido', a.headgearColorId)) errors.push(`cor da peça de cabeça "${a.headgearColorId}"`);
  if (a.insigniaId !== null && !has(content.insignias, a.insigniaId)) errors.push(`insígnia "${a.insigniaId}"`);
  return errors;
}

/** Regras de convivência entre peças, para mostrar ao jogador (não mudam nada no jogo). */
export function appearanceNotes(a: Appearance, content: AppearanceContent): string[] {
  const notes: string[] = [];
  const head = content.headgear.find((h) => h.id === a.headgearId);
  const race = content.races.find((r) => r.id === a.raceId);
  if (head?.hidesHair) notes.push('o cabelo fica escondido pela peça de cabeça');
  if (head && race?.trait === 'chifres') notes.push('os chifres atravessam a peça de cabeça');
  if (head && race?.trait === 'orelhas') notes.push('as orelhas saem pelas laterais');
  if (head?.shape === 'elmo' && race?.trait === 'presas') notes.push('as presas aparecem abaixo do elmo');
  return notes;
}
