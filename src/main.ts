import * as Phaser from 'phaser';
import { GameClock, type GameSpeed } from './core/clock';
import { createTestWorld, Simulation, TICK_RATE } from './core/simulation';
import { loadContent } from './data/content';
import { IndexedDbStorage, MemoryStorage, type KeyValueStorage } from './platform/storage';
import { GameScene } from './render/GameScene';
import { SaveManager, type SaveSlot } from './save/saveManager';
import { Hud } from './ui/hud';

/** Salvamento automático a cada 2 minutos de jogo. */
const AUTOSAVE_TICKS = 120 * TICK_RATE;

async function start(): Promise<void> {
  const content = loadContent();
  const map = content.maps.find((m) => m.id === 'map.test')!;
  const mapWidth = map.rows[0]!.length;
  const mapHeight = map.rows.length;

  let storage: KeyValueStorage;
  try {
    storage = new IndexedDbStorage();
    await storage.keys();
  } catch {
    storage = new MemoryStorage();
  }
  const saves = new SaveManager(storage, { gameVersion: __GAME_VERSION__, redirects: content.redirects });

  const clock = new GameClock();
  let sim = new Simulation(createTestWorld(Date.now() >>> 0, mapWidth, mapHeight));
  let saving = false;

  const hud = new Hud(
    {
      setSpeed: (speed) => setSpeed(speed),
      save: () => void doSave('manual', true),
      load: () => void doLoad(),
    },
    __GAME_VERSION__,
  );

  function setSpeed(speed: GameSpeed): void {
    clock.setSpeed(speed);
    hud.setSpeed(speed);
  }

  async function doSave(slot: SaveSlot, announce: boolean): Promise<void> {
    if (saving) return;
    saving = true;
    try {
      await saves.save(slot, sim.snapshot());
      if (announce) hud.toast('Jogo salvo');
    } catch (error) {
      hud.toast(`Falha ao salvar. O save anterior foi mantido.\n${String(error)}`, 4000);
    } finally {
      saving = false;
    }
  }

  async function doLoad(): Promise<void> {
    const result = await saves.loadLatest();
    if (!result) {
      hud.toast('Nenhum save encontrado');
      return;
    }
    sim = new Simulation(result.world);
    setSpeed(0);
    hud.toast(result.source === 'previous' ? 'Save atual estava corrompido. Carregado o anterior.' : 'Jogo carregado (pausado)', 2500);
  }

  // Continua de onde parou, se houver save.
  const latest = await saves.loadLatest();
  if (latest) {
    sim = new Simulation(latest.world);
    setSpeed(0);
    hud.toast('Jogo continuado do último save (pausado)', 2500);
  } else {
    setSpeed(1);
  }

  // Ao ir para segundo plano: pausa e salva. Ao voltar, continua pausado.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      setSpeed(0);
      void doSave('auto', false);
    } else {
      hud.toast('Jogo pausado');
    }
  });
  window.addEventListener('pagehide', () => void doSave('auto', false));

  const scene = new GameScene({
    getSim: () => sim,
    clock,
    map,
    tiles: content.tiles,
    onTicks: (ticks) => {
      for (let i = 0; i < ticks; i++) {
        sim.step();
        if (sim.tick % AUTOSAVE_TICKS === 0) void doSave('auto', false);
      }
      hud.setClock(sim.tick, sim.timeSeconds);
      const entity = sim.world.entities['char.test'];
      if (sim.pendingCommands.length > 0) hud.setIntent('Ordem na fila: aplicada quando o tempo voltar a correr');
      else if (entity?.target) hud.setIntent('Movendo até o destino');
      else hud.setIntent('Toque no mapa para mover o personagem');
    },
    onTapTile: (x, y) => sim.enqueue({ type: 'move', entityId: 'char.test', x, y }),
  });

  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#14110f',
    pixelArt: true,
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    scene,
  });
}

start().catch((error: unknown) => {
  document.body.innerHTML = '';
  const pre = document.createElement('pre');
  pre.id = 'fatal';
  pre.textContent = `O jogo não pôde iniciar.\n\n${error instanceof Error ? error.message : String(error)}`;
  document.body.appendChild(pre);
});
