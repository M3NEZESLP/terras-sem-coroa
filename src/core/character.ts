import type { ClassDef, ItemDef, TestCharDef } from '../schemas/content';
import type { Loadout } from './appearance';
import { derivedStats } from './stats';
import { EMPTY_ABILITIES, type AbilitySlots, type Appearance, type Attributes, type Entity, type Vec2 } from './world';

/** Velocidade de quem ainda não tem atributos (NPCs simples e personagens antigos). */
export const DEFAULT_SPEED = 2.25;
export const NPC_SPEED = 1.6;

/** Proteção total dos equipamentos (tronco + escudo), para a armadura efetiva. */
export function equipmentArmor(items: ItemDef[], armorId: string | null, shieldId: string | null): number {
  let total = 0;
  for (const id of [armorId, shieldId]) {
    const item = items.find((i) => i.id === id);
    if (item && item.slot !== 'arma') total += item.armor;
  }
  return total;
}

function slotsFrom(abilities: readonly string[]): AbilitySlots {
  const slots = EMPTY_ABILITIES();
  slots.known = [...abilities];
  abilities.slice(0, 3).forEach((id, i) => { slots.equipped[i] = id; });
  return slots;
}

interface BaseFields {
  id: string;
  kind: Entity['kind'];
  name: string;
  pos: Vec2;
  appearance: Appearance;
}

function entityWith(b: BaseFields, extra: {
  loadout: Loadout; originClassId: string | null; attributes: Attributes | null; abilities: readonly string[];
  archetypeId?: string | null; speed: number; wander?: Entity['wander']; items: ItemDef[];
}): Entity {
  const stats = extra.attributes ? derivedStats(extra.attributes, equipmentArmor(extra.items, extra.loadout.armorId, extra.loadout.shieldId)) : null;
  return {
    id: b.id,
    kind: b.kind,
    name: b.name,
    archetypeId: extra.archetypeId ?? null,
    postureId: 'posture.defensive',
    pos: { ...b.pos },
    prevPos: { ...b.pos },
    target: null,
    path: [],
    speed: stats ? stats.moveSpeed : extra.speed,
    facing: 'front',
    appearance: { ...b.appearance },
    armorId: extra.loadout.armorId,
    weaponId: extra.loadout.weaponId,
    shieldId: extra.loadout.shieldId,
    originClassId: extra.originClassId,
    attributes: extra.attributes ? { ...extra.attributes } : null,
    hp: stats ? stats.maxHp : null,
    mana: stats ? stats.maxMana : null,
    abilities: slotsFrom(extra.abilities),
    inventory: [],
    action: null,
    wander: extra.wander ?? null,
  };
}

/**
 * Personagem criado pelo jogador (TSC-MEC-04): a classe define só o começo —
 * atributos, equipamento e habilidades. Começa com vida e mana cheias, postura defensiva.
 */
export function createFromClass(b: BaseFields, cls: ClassDef, items: ItemDef[]): Entity {
  if (!cls.selectable || !cls.attributes) throw new Error(`classe "${cls.id}" não pode ser escolhida na criação`);
  return entityWith(b, {
    loadout: { armorId: cls.armorId, weaponId: cls.weaponId, shieldId: cls.shieldId },
    originClassId: cls.id,
    attributes: cls.attributes,
    abilities: cls.abilities,
    speed: DEFAULT_SPEED,
    items,
  });
}

/** Aren, Lysa e Miran do cenário técnico, com os atributos originais da TSC-MEC-01. */
export function createTestChar(t: TestCharDef, pos: Vec2, items: ItemDef[]): Entity {
  return entityWith({ id: `char.${t.id.split('.')[1]}`, kind: 'player', name: t.name, pos, appearance: t.appearance }, {
    loadout: { armorId: t.armorId, weaponId: t.weaponId, shieldId: t.shieldId },
    originClassId: null,
    attributes: t.attributes,
    abilities: t.abilities,
    speed: DEFAULT_SPEED,
    items,
  });
}

/** NPC sorteado por arquétipo. Sem atributos até o combate (E3). */
export function createNpc(b: BaseFields, archetypeId: string, loadout: Loadout, items: ItemDef[], wander: Entity['wander']): Entity {
  return entityWith(b, { loadout, originClassId: null, attributes: null, abilities: [], archetypeId, speed: NPC_SPEED, wander, items });
}
