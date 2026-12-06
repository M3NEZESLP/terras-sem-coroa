import type { GameSpeed } from '../core/clock';

export interface HudActions {
  setSpeed: (speed: GameSpeed) => void;
  save: () => void;
  load: () => void;
  attack: () => void;
  center: () => void;
  newGame: () => void;
  /** Entra no cenário técnico (Aren, Lysa e Miran) ou volta para a partida normal. */
  toggleTechnical: () => void;
}

/** Barra de controles em HTML/CSS por cima do jogo. */
export class Hud {
  private speedButtons = new Map<GameSpeed, HTMLButtonElement>();
  private clockEl: HTMLElement;
  private intentEl: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer: number | undefined;
  private techButton: HTMLButtonElement;
  private versionText = '';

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
      mk('Atacar', 'Golpe visual (o combate chega na E3)', actions.attack),
      mk('Centralizar', 'Câmera no personagem', actions.center),
      mk('Novo', 'Novo jogo com novo personagem', actions.newGame),
    );
    this.techButton = mk('Cenário técnico', 'Testes com Aren, Lysa e Miran (não grava no save normal)', actions.toggleTechnical);
    play.append(this.techButton);

    hud.append(speeds, this.clockEl, files, play);
    this.intentEl = document.getElementById('intent')!;
    this.toastEl = document.getElementById('toast')!;
    this.versionText = `Terras Sem Coroa v${version} · E2`;
    document.getElementById('version')!.textContent = this.versionText;
  }

  /** Mostra se está no cenário técnico (botões de save avisam que não gravam). */
  setTechnical(on: boolean): void {
    this.techButton.textContent = on ? 'Voltar à partida' : 'Cenário técnico';
    this.techButton.classList.toggle('active', on);
    document.getElementById('version')!.textContent = on ? `${this.versionText} · CENÁRIO TÉCNICO` : this.versionText;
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
