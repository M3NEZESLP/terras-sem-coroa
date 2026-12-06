/**
 * Toda ordem do jogador vira um comando. A simulação aplica os comandos
 * no início do próximo tick. Em pausa eles ficam na fila e não avançam o tempo.
 */
export type Command =
  | { type: 'move'; entityId: string; x: number; y: number }
  /** Só o golpe visual (E1). Não causa dano. */
  | { type: 'attack_visual'; entityId: string };
