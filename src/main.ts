import * as Phaser from 'phaser';
import { appearanceErrors } from './core/appearance';
import { GameClock, type GameSpeed } from './core/clock';
import { gridFromMap } from './core/grid';
import { Simulation, TICK_RATE, type SimOptions } from './core/simulation';
import { DEFAULT_APPEARANCE, type Entity, type WorldState } from './core/world';
import { createNewWorld, E1_NPCS } from './core/worldgen';
import { loadContent } from './data/content';
import { IndexedDbStorage, MemoryStorage, type KeyValueStorage } from './platform/storage';
import { assetList, CharacterArt, loadImages } from './render/character/charArt';
import { GameScene, PIXEL_RATIO } from './render/GameScene';
import { SaveManager, type SaveSlot } from './save/saveManager';
import { openCreator } from './ui/creator';
import { Hud } from './ui/hud';

/** Salvamento automático a cada 2 minutos de jogo. */
const AUTOSAVE_TICKS = 120 * TICK_RATE;

async function start(): Promise<void> {
  const content = loadContent();
  const map = content.maps.find((m) => m.id === 'map.test')!;
  const grid = gridFromMap(map, content.tiles);
  const simOptions: SimOptions = {
    grid,
    weaponInterval: (id) => {
      const item = content.items.find((i) => i.id === id);
      return item?.slot === 'arma' ? item.interval : undefined;
    },
  };

  const images = await loadImages(`${import.meta.env.BASE_URL}assets/char/`, assetList(content.appearance));
  const art = new CharacterArt(images, content.appearance, content.items);

  let storage: KeyValueStorage;
  try {
    storage = new IndexedDbStorage();
    await storage.keys();
  } catch {
    storage = new MemoryStorage();
  }
  const saves = new SaveManager(storage, { gameVersion: __GAME_VERSION__, redirects: content.redirects });

  const clock = new GameClock();
  let sim: Simulation;
  let saving = false;
  let scene: GameScene | null = null;

  /** Aparência com ID que não existe mais volta para a padrão (nunca trava o jogo). */
  const repair = (world: WorldState): WorldState => {
    for (const e of Object.values(world.entities)) {
      if (appearanceErrors(e.appearance, content.appearance, true).length > 0) e.appearance = { ...DEFAULT_APPEARANCE };
    }
    return world;
  };
  const player = (): Entity | undefined => Object.values(sim.world.entities).find((e) => e.kind === 'player');

  const PIXEL_KEY = 'tsc.visual.pixel';
  let pixelOn = true;
  try { pixelOn = localStorage.getItem(PIXEL_KEY) !== '0'; } catch { /* sem armazenamento: usa o padrão */ }
  const hud = new Hud(
    {
      setSpeed: (speed) => setSpeed(speed),
      save: () => void doSave('manual', true),
      load: () => void doLoad(),
      attack: () => { const p = player(); if (p) sim.enqueue({ type: 'attack_visual', entityId: p.id }); },
      center: () => scene?.centerOnPlayer(),
      newGame: () => void newGame(),
      pixelOn,
      togglePixel: () => {
        pixelOn = !pixelOn;
        try { localStorage.setItem(PIXEL_KEY, pixelOn ? '1' : '0'); } catch { /* ignora */ }
        scene?.setPixelMode(pixelOn);
        return pixelOn;
      },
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
    sim = new Simulation(repair(result.world), simOptions);
    setSpeed(0);
    scene?.centerOnPlayer();
    hud.toast(result.source === 'previous' ? 'Save atual estava corrompido. Carregado o anterior.' : 'Jogo carregado (pausado)', 2500);
  }

  async function createWorld(initial = DEFAULT_APPEARANCE): Promise<Simulation> {
    const choice = await openCreator(art, content.appearance, content.items, initial);
    const world = createNewWorld({
      seed: (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0,
      mapId: map.id,
      grid,
      player: { name: choice.name, appearance: choice.appearance, loadout: choice.loadout },
      npcArchetypes: E1_NPCS,
      content,
    });
    return new Simulation(world, simOptions);
  }

  async function newGame(): Promise<void> {
    const before = clock.speed;
    setSpeed(0);
    try {
      sim = await createWorld(player()?.appearance ?? DEFAULT_APPEARANCE);
      setSpeed(1);
      scene?.centerOnPlayer();
      hud.toast('Novo jogo. O save antigo só é trocado quando você salvar.', 2600);
    } catch {
      setSpeed(before);
    }
  }

  // Continua de onde parou, se houver save; senão, cria o personagem.
  const latest = await saves.loadLatest();
  if (latest) {
    sim = new Simulation(repair(latest.world), simOptions);
    setSpeed(0);
    hud.toast('Jogo continuado do último save (pausado)', 2500);
  } else {
    sim = await createWorld();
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

  scene = new GameScene({
    getSim: () => sim,
    clock,
    map,
    tiles: content.tiles,
    art,
    onTicks: (ticks) => {
      for (let i = 0; i < ticks; i++) {
        sim.step();
        if (sim.tick % AUTOSAVE_TICKS === 0) void doSave('auto', false);
      }
      hud.setClock(sim.tick, sim.timeSeconds);
      const p = player();
      if (sim.pendingCommands.length > 0) hud.setIntent('Ordem na fila: aplicada quando o tempo voltar a correr');
      else if (p?.action) hud.setIntent('Golpe (só visual nesta etapa)');
      else if (p?.target) hud.setIntent('Andando até o destino');
      else hud.setIntent('Toque para andar · arraste para mover a câmera · pinça para zoom');
    },
    onTapTile: (x, y) => {
      const p = player();
      if (p) sim.enqueue({ type: 'move', entityId: p.id, x, y });
    },
  });
  scene.setPixelMode(pixelOn);

  // A tela do celular tem mais pixels que o tamanho em CSS: o jogo desenha na densidade real
  // (PIXEL_RATIO) e é mostrado reduzido, para não ficar embaçado.
  const size = () => ({ width: Math.round(window.innerWidth * PIXEL_RATIO), height: Math.round(window.innerHeight * PIXEL_RATIO) });
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#14110f',
    pixelArt: true,
    input: { activePointers: 3 },
    scale: { mode: Phaser.Scale.NONE, ...size(), zoom: 1 / PIXEL_RATIO },
    scene,
  });
  window.addEventListener('resize', () => {
    const s = size();
    game.scale.resize(s.width, s.height);
  });
}

start().catch((error: unknown) => {
  document.body.innerHTML = '';
  const pre = document.createElement('pre');
  pre.id = 'fatal';
  pre.textContent = `O jogo não pôde iniciar.\n\n${error instanceof Error ? error.message : String(error)}`;
  document.body.appendChild(pre);
});
