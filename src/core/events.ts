/**
 * Eventos que a simulação emite. A tela e a interface só reagem a eles;
 * nunca alteram o estado diretamente.
 */
export type SimEvent =
  | { type: 'command_applied'; tick: number; command: string; entityId: string }
  | { type: 'command_rejected'; tick: number; command: string; reason: string }
  | { type: 'arrived'; tick: number; entityId: string; x: number; y: number }
  | { type: 'attack_visual'; tick: number; entityId: string; durationTicks: number };

type Listener = (event: SimEvent) => void;

export class EventBus {
  private listeners = new Set<Listener>();

  on(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: SimEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}
