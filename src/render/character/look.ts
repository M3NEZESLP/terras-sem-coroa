import type { Appearance } from '../../core/world';
import type { AppearanceContent, ItemDef } from '../../schemas/content';
import type { Look } from './chibi';

const FALLBACK = '#808080';

/** Altura visual estável por personagem: sai do ID, dentro da faixa da raça. */
export function visualHeight(id: string, raceMin: number, raceMax: number): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return raceMin + (raceMax - raceMin) * ((h % 1000) / 999);
}

/**
 * Traduz IDs (aparência + equipamento) em cores e formatos para o desenho.
 * Um ID que não existe vira um padrão neutro: o jogo nunca trava por causa de aparência.
 */
export function resolveLook(
  who: { id: string; appearance: Appearance; armorId: string | null; weaponId: string | null; shieldId: string | null },
  content: AppearanceContent,
  items: ItemDef[],
): Look {
  const a = who.appearance;
  const hex = (id: string | null) => content.colors.find((c) => c.id === id)?.hex ?? FALLBACK;
  const race = content.races.find((r) => r.id === a.raceId) ?? content.races[0]!;
  const hair = content.hair.find((h) => h.id === a.hairId);
  const head = content.headgear.find((h) => h.id === a.headgearId);
  const insignia = content.insignias.find((i) => i.id === a.insigniaId);
  const armor = items.find((i) => i.id === who.armorId);
  const weapon = items.find((i) => i.id === who.weaponId);
  const shield = items.find((i) => i.id === who.shieldId);
  return {
    skin: hex(a.skinColorId),
    trait: race.trait,
    eyes: content.eyes.find((e) => e.id === a.eyesId)?.shape ?? 'oval',
    hair: hair ? { shape: hair.shape, color: hex(a.hairColorId) } : null,
    // Sem proteção equipada, aparece a roupa de baixo (túnica) na cor do tecido.
    trunk: armor?.slot === 'tronco' ? armor.visual.trunk : 'tunica',
    cloth: hex(a.clothColorId),
    head: head ? { shape: head.shape, color: a.headgearColorId ? hex(a.headgearColorId) : '#5a544c', hidesHair: head.hidesHair } : null,
    insignia: insignia ? { shape: insignia.shape, color: insignia.hex } : null,
    weapon: weapon?.slot === 'arma' ? { shape: weapon.visual.shape, attack: weapon.visual.attack } : null,
    shield: shield?.slot === 'escudo' ? { shape: shield.visual.shape } : null,
    height: visualHeight(who.id, race.heightMin, race.heightMax),
  };
}
