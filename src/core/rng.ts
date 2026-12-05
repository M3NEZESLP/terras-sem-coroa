/**
 * Gerador de números aleatórios com semente (sfc32).
 * O estado cabe em 4 inteiros de 32 bits e é salvo no save,
 * para que o mesmo combate possa ser reproduzido.
 */
export type RngState = readonly [number, number, number, number];

export function seedRng(seed: number): RngState {
  // Espalha a semente em 4 palavras (splitmix32).
  let s = seed >>> 0;
  const next = (): number => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
  const state: [number, number, number, number] = [next(), next(), next(), next()];
  const rng = new Rng(state);
  for (let i = 0; i < 12; i++) rng.nextUint32(); // aquece o gerador
  return rng.getState();
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(state: RngState) {
    [this.a, this.b, this.c, this.d] = state;
  }

  getState(): RngState {
    return [this.a, this.b, this.c, this.d];
  }

  nextUint32(): number {
    const t = (((this.a + this.b) >>> 0) + this.d) >>> 0;
    this.d = (this.d + 1) >>> 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) >>> 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) >>> 0;
    return t >>> 0;
  }

  /** Número em [0, 1). */
  next(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Verdadeiro com a chance indicada em porcentagem (30 = 30%). */
  chance(percent: number): boolean {
    return this.next() * 100 < percent;
  }
}
