/**
 * Toda ordem do jogador vira um comando. A simulação aplica os comandos
 * no início do próximo tick. Em pausa eles ficam na fila e não avançam o tempo.
 */
export type Command = { type: 'move'; entityId: string; x: number; y: number };
