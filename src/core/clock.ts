import { TICK_SECONDS } from './simulation';

export type GameSpeed = 0 | 1 | 2;

/** Intervalo máximo entre quadros. O excesso é descartado (travadas não avançam o mundo). */
export const MAX_FRAME_MS = 250;

/**
 * Converte tempo real em ticks da simulação.
 * Pausa = 0 ticks. 2x = o dobro de ticks pelo mesmo tempo real.
 */
export class GameClock {
  private accumulator = 0;
  private _speed: GameSpeed = 1;

  get speed(): GameSpeed {
    return this._speed;
  }

  setSpeed(speed: GameSpeed): void {
    this._speed = speed;
    if (speed === 0) this.accumulator = 0;
  }

  /** Recebe o tempo real do quadro e devolve quantos ticks rodar. */
  advance(realDeltaMs: number): number {
    if (this._speed === 0) return 0;
    const delta = Math.min(Math.max(realDeltaMs, 0), MAX_FRAME_MS) / 1000;
    this.accumulator += delta * this._speed;
    let ticks = 0;
    while (this.accumulator >= TICK_SECONDS - 1e-9) {
      this.accumulator -= TICK_SECONDS;
      ticks++;
    }
    if (this.accumulator < 0) this.accumulator = 0;
    return ticks;
  }

  /** Fração entre o último tick e o próximo (0 a 1), para interpolar o desenho. */
  get alpha(): number {
    return this._speed === 0 ? 1 : Math.min(1, this.accumulator / TICK_SECONDS);
  }
}
