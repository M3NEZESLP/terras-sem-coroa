import type { Attributes } from './world';

/**
 * Estatísticas derivadas (fórmulas da TSC-MEC-01). Valores decimais preservados;
 * arredondar só para mostrar.
 */
export interface DerivedStats {
  maxHp: number;
  maxMana: number;
  manaRegen: number;
  accuracy: number;
  dodge: number;
  moveSpeed: number;
  /** Armadura efetiva = proteção dos equipamentos + VIG × 0,5, limitada a 0–90. */
  armor: number;
}

export function derivedStats(a: Attributes, equipmentArmor: number): DerivedStats {
  return {
    maxHp: 60 + a.vig * 8,
    maxMana: 20 + a.men * 8,
    manaRegen: round(0.5 + a.men * 0.1),
    accuracy: 75 + a.agi * 2,
    dodge: 5 + a.agi * 1.5,
    moveSpeed: round(2 + a.agi * 0.05),
    armor: Math.min(90, Math.max(0, equipmentArmor + a.vig * 0.5)),
  };
}

/** Dano físico bruto = dano-base da arma + FOR × 2. */
export function physicalDamage(a: Attributes, weaponDamage: number): number {
  return weaponDamage + a.for * 2;
}

/** Dano mágico bruto = dano-base da habilidade + MEN × 2. */
export function magicDamage(a: Attributes, baseDamage: number): number {
  return baseDamage + a.men * 2;
}

/** Intervalo efetivo de ataque = intervalo-base / (1 + AGI × 0,025). */
export function attackInterval(a: Attributes, baseInterval: number): number {
  return baseInterval / (1 + a.agi * 0.025);
}

/** Evita lixo de ponto flutuante (0,30000000000000004). */
function round(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
