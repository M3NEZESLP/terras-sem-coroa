import type { GameSpeed } from '../core/clock';

export interface HudActions {
  setSpeed: (speed: GameSpeed) => void;
  save: () => void;
  load: () => void;
  attack: () => void;
  center: () => void;
  newGame: () => void;
  /** Teste visual: liga/desliga o personagem em pixel art. Devolve o novo estado. */
  togglePixel: () => boolean;
  pixelOn: boolean;
}

/** Barra de controles em HTML/CSS por cima do jogo. */
export class Hud {
  private speedButtons = new Map<GameSpeed, HTMLButtonElement>();
  private clockEl: HTMLElement;
  private intentEl: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer: number | undefined;

  constructor(actions: HudActions, version: string) {
    const hud = document.getElementById('hud')!;
    const speeds = document.createElement('div');
    speeds.className = 'group';
    const labels: [GameSpeed, string][] = [
      [0, 'Pausa'],
      [1, '1x'],
      [2, '2x'],
    ];
    for (const [speed, label] of labels) {
      const button = document.createElement('button');
      button.textContent = label;
      button.setAttribute('aria-label', speed === 0 ? 'Pausar' : `Velocidade ${label}`);
      button.addEventListener('click', () => actions.setSpeed(speed));
      speeds.appendChild(button);
      this.speedButtons.set(speed, button);
    }

    this.clockEl = document.createElement('div');
    this.clockEl.id = 'clock';

    const files = document.createElement('div');
    files.className = 'group';
    const saveButton = document.createElement('button');
    saveButton.textContent = 'Salvar';
    saveButton.addEventListener('click', actions.save);
    const loadButton = document.createElement('button');
    loadButton.textContent = 'Carregar';
    loadButton.addEventListener('click', actions.load);
    files.append(saveButton, loadButton);

    const play = document.createElement('div');
    play.className = 'group';
    const mk = (text: string, label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.setAttribute('aria-label', label);
      b.addEventListener('click', fn);
      return b;
    };
    play.append(
      mk('Atacar', 'Golpe visual (sem dano na E1)', actions.attack),
      mk('Centralizar', 'Câmera no personagem', actions.center),
      mk('Novo', 'Novo jogo com novo personagem', actions.newGame),
    );
    const visual = mk('', 'Trocar o visual do personagem (teste)', () => setVisual(actions.togglePixel()));
    const setVisual = (on: boolean) => { visual.textContent = on ? 'Visual: Pixel' : 'Visual: Liso'; };
    setVisual(actions.pixelOn);
    play.append(visual);

    hud.append(speeds, this.clockEl, files, play);
    this.intentEl = document.getElementById('intent')!;
    this.toastEl = document.getElementById('toast')!;
    document.getElementById('version')!.textContent = `Terras Sem Coroa v${version} · E1`;
  }

  setSpeed(speed: GameSpeed): void {
    for (const [s, button] of this.speedButtons) button.classList.toggle('active', s === speed);
  }

  setClock(tick: number, seconds: number): void {
    this.clockEl.textContent = `Tempo ${seconds.toFixed(1).replace('.', ',')} s · tick ${tick}`;
  }

  setIntent(text: string): void {
    this.intentEl.textContent = text;
  }

  toast(text: string, ms = 1800): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
}
