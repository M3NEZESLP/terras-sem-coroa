import type { AppearanceContent, ArchetypeDef, ItemDef } from '../schemas/content';
import { Rng, seedRng } from './rng';
import type { Appearance } from './world';

export interface Loadout {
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

/**
 * Sorteia aparência e equipamento visível de um NPC conforme o tipo (TSC-MEC-03-B).
 * Mesmo arquétipo + mesma semente = mesmo resultado, sempre.
 */
export function generateNpc(seed: number, archetype: ArchetypeDef, content: AppearanceContent, items: ItemDef[]): { appearance: Appearance; loadout: Loadout } {
  const rng = new Rng(seedRng(seed));
  const colors = (group: string) => content.colors.filter((c) => c.group === group).map((c) => c.id);
  const body = pick(rng, content.bodies).id;
  const appearance: Appearance = {
    bodyId: body,
    skinColorId: pick(rng, colors('pele')),
    eyesId: pick(rng, content.eyes).id,
    hairId: rng.chance(8) ? null : pick(rng, content.hair).id,
    hairColorId: pick(rng, colors('cabelo')),
    outfitId: pick(rng, archetype.outfits),
    clothColorId: pick(rng, archetype.clothColors),
    shoeColorId: pick(rng, colors('sapato')),
  };
  let weaponId: string | null = null;
  let shieldId: string | null = null;
  if (archetype.weapons.length > 0 && rng.chance(archetype.weaponChance)) weaponId = pick(rng, archetype.weapons);
  const weapon = items.find((i) => i.id === weaponId);
  const oneHanded = !weapon || (weapon.slot === 'arma' && weapon.hands === 1);
  if (archetype.shields.length > 0 && oneHanded) shieldId = pick(rng, archetype.shields);
  return { appearance, loadout: { weaponId, shieldId } };
}

/** Confere se uma aparência só usa IDs que existem (ex.: a escolhida na criação de personagem). */
export function appearanceErrors(a: Appearance, content: AppearanceContent, allowExclusive = false): string[] {
  const errors: string[] = [];
  const has = (list: { id: string }[], id: string) => list.some((e) => e.id === id);
  const color = (group: string, id: string) => content.colors.some((c) => c.group === group && c.id === id);
  if (!has(content.bodies, a.bodyId)) errors.push(`corpo "${a.bodyId}"`);
  if (!color('pele', a.skinColorId)) errors.push(`pele "${a.skinColorId}"`);
  if (!has(content.eyes, a.eyesId)) errors.push(`olhos "${a.eyesId}"`);
  if (a.hairId !== null && !has(content.hair, a.hairId)) errors.push(`cabelo "${a.hairId}"`);
  if (!color('cabelo', a.hairColorId)) errors.push(`cor do cabelo "${a.hairColorId}"`);
  if (a.outfitId !== null) {
    const outfit = content.outfits.find((o) => o.id === a.outfitId);
    if (!outfit) errors.push(`roupa "${a.outfitId}"`);
    else if (outfit.exclusive && !allowExclusive) errors.push(`roupa exclusiva de NPC "${a.outfitId}"`);
  }
  if (!color('tecido', a.clothColorId)) errors.push(`cor do tecido "${a.clothColorId}"`);
  if (!color('sapato', a.shoeColorId)) errors.push(`cor do sapato "${a.shoeColorId}"`);
  return errors;
}
