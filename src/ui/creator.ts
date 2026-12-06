import { appearanceErrors, appearanceNotes } from '../core/appearance';
import { equipmentArmor } from '../core/character';
import { derivedStats, physicalDamage } from '../core/stats';
import { DEFAULT_APPEARANCE, type Appearance, type Facing } from '../core/world';
import { drawCharacter } from '../render/character/chibi';
import { resolveLook } from '../render/character/look';
import type { AppearanceContent, ClassDef, ItemDef } from '../schemas/content';

export interface CreatorResult {
  name: string;
  classId: string;
  appearance: Appearance;
}

const FACINGS: Facing[] = ['front', 'right', 'back', 'left'];
const NAMES = ['Viajante', 'Andarilho', 'Errante', 'Forasteiro'];
const fmt = (v: number) => (Math.round(v * 100) / 100).toString().replace('.', ',');

/**
 * Tela de criação de personagem (TSC-MEC-04, TSC-MEC-03-C).
 * Monta só IDs (nome, raça, classe inicial, aparência). Quem cria o mundo é o main.
 */
export function openCreator(content: AppearanceContent, items: ItemDef[], classes: ClassDef[], initial?: { appearance: Appearance; classId: string | null }): Promise<CreatorResult> {
  return new Promise((resolve) => {
    const selectable = classes.filter((c) => c.selectable);
    const a: Appearance = { ...(initial?.appearance ?? DEFAULT_APPEARANCE), insigniaId: null };
    if (appearanceErrors(a, content).length > 0) Object.assign(a, DEFAULT_APPEARANCE);
    let classId = selectable.some((c) => c.id === initial?.classId) ? initial!.classId! : selectable[0]!.id;
    let name = NAMES[Math.floor(Math.random() * NAMES.length)]!;
    let facing = 0;

    const root = document.createElement('div');
    root.id = 'creator';
    root.innerHTML = `
      <div class="cr-head"><h1>Novo personagem</h1><p>Você não nasceu para salvar o mundo. Você nasceu nele. Toque no personagem para girar.</p></div>
      <canvas class="cr-preview" width="420" height="260"></canvas>
      <div class="cr-body"></div>
      <div class="cr-foot"><button class="cr-random">Sortear aparência</button><button class="cr-start">Começar</button></div>`;
    document.body.appendChild(root);
    const preview = root.querySelector<HTMLCanvasElement>('.cr-preview')!;
    const body = root.querySelector<HTMLDivElement>('.cr-body')!;
    const colors = (group: string) => content.colors.filter((c) => c.group === group);
    const race = () => content.races.find((r) => r.id === a.raceId)!;
    const cls = () => selectable.find((c) => c.id === classId)!;

    const section = (label: string, build: (el: HTMLDivElement) => void, extraClass = '') => {
      const sec = document.createElement('div');
      sec.className = 'cr-sec';
      sec.innerHTML = `<div class="cr-lbl">${label}</div>`;
      const el = document.createElement('div');
      el.className = 'cr-row ' + extraClass;
      build(el);
      sec.appendChild(el);
      body.appendChild(sec);
    };
    const button = (el: HTMLElement, text: string, on: boolean, click: () => void) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.className = on ? 'on' : '';
      b.addEventListener('click', () => { click(); render(); });
      el.appendChild(b);
    };
    const swatches = (el: HTMLElement, list: { id: string; name: string; hex: string }[], get: () => string | null, set: (id: string) => void) => {
      for (const c of list) {
        const b = document.createElement('button');
        b.className = 'sw' + (get() === c.id ? ' on' : '');
        b.style.background = c.hex;
        b.title = c.name;
        b.setAttribute('aria-label', c.name);
        b.addEventListener('click', () => { set(c.id); render(); });
        el.appendChild(b);
      }
    };

    function classInfo(): string {
      const c = cls();
      const attrs = c.attributes!;
      const stats = derivedStats(attrs, equipmentArmor(items, c.armorId, c.shieldId));
      const weapon = items.find((i) => i.id === c.weaponId);
      const gear = [c.weaponId, c.shieldId, c.armorId].map((id) => items.find((i) => i.id === id)?.name).filter(Boolean).join(', ');
      const dmg = weapon?.slot === 'arma' ? physicalDamage(attrs, weapon.damage) : 0;
      return `<div class="cr-class">${c.summary}<br>
        <b>Força</b> ${attrs.for} · <b>Agilidade</b> ${attrs.agi} · <b>Vigor</b> ${attrs.vig} · <b>Mente</b> ${attrs.men}<br>
        Vida ${stats.maxHp} · Mana ${stats.maxMana} · Dano físico ${dmg} · Armadura ${fmt(stats.armor)} · Velocidade ${fmt(stats.moveSpeed)}<br>
        Começa com: ${gear}${c.abilities.length ? '' : ' (sem habilidades iniciais)'}<br>
        <span class="cr-note">A classe é só o ponto de partida: depois o personagem pode aprender qualquer coisa.</span></div>`;
    }

    function render(): void {
      body.innerHTML = '';
      const nameSec = document.createElement('div');
      nameSec.className = 'cr-sec';
      nameSec.innerHTML = '<div class="cr-lbl">Nome</div>';
      const input = document.createElement('input');
      input.className = 'cr-name';
      input.maxLength = 20;
      input.value = name;
      input.addEventListener('input', () => { name = input.value; });
      nameSec.appendChild(input);
      body.appendChild(nameSec);

      section('Raça (só aparência: não muda atributos)', (el) => content.races.forEach((r) => button(el, r.name, a.raceId === r.id, () => {
        a.raceId = r.id;
        if (!r.skins.includes(a.skinColorId)) a.skinColorId = r.skins[1] ?? r.skins[0]!;
      })));
      section('Classe inicial', (el) => {
        selectable.forEach((c) => button(el, c.name, classId === c.id, () => { classId = c.id; }));
        const info = document.createElement('div');
        info.innerHTML = classInfo();
        el.appendChild(info.firstElementChild!);
      });
      section('Pele', (el) => swatches(el, colors('pele').filter((c) => race().skins.includes(c.id)), () => a.skinColorId, (id) => (a.skinColorId = id)));
      section('Olhos', (el) => content.eyes.forEach((e) => button(el, e.name, a.eyesId === e.id, () => (a.eyesId = e.id))));
      section('Cabelo', (el) => {
        button(el, 'Careca', a.hairId === null, () => (a.hairId = null));
        content.hair.forEach((h) => button(el, h.name, a.hairId === h.id, () => (a.hairId = h.id)));
      });
      section('Cor do cabelo', (el) => swatches(el, colors('cabelo'), () => a.hairColorId, (id) => (a.hairColorId = id)));
      section('Cor do tecido (só as partes de pano)', (el) => swatches(el, colors('tecido'), () => a.clothColorId, (id) => (a.clothColorId = id)));
      section('Na cabeça (só aparência)', (el) => {
        button(el, 'Nada', a.headgearId === null, () => { a.headgearId = null; a.headgearColorId = null; });
        content.headgear.forEach((h) => button(el, h.name, a.headgearId === h.id, () => { a.headgearId = h.id; a.headgearColorId ??= h.shape === 'chapeu' ? 'cor.tecido_palha' : 'cor.tecido_cinza'; }));
      });
      if (a.headgearId !== null && a.headgearId !== 'cabeca.elmo') {
        section('Cor da peça de cabeça', (el) => swatches(el, colors('tecido'), () => a.headgearColorId, (id) => (a.headgearColorId = id)));
      }
      const notes = appearanceNotes(a, content);
      if (notes.length) {
        const n = document.createElement('div');
        n.className = 'cr-sec cr-note';
        n.textContent = 'Regras de aparência: ' + notes.join(' · ') + '.';
        body.appendChild(n);
      }
    }

    const pickRandom = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
    root.querySelector('.cr-random')!.addEventListener('click', () => {
      const r = race();
      a.skinColorId = pickRandom(r.skins);
      a.eyesId = pickRandom(content.eyes).id;
      a.hairId = Math.random() < 0.08 ? null : pickRandom(content.hair).id;
      a.hairColorId = pickRandom(colors('cabelo')).id;
      a.clothColorId = pickRandom(colors('tecido')).id;
      const h = Math.random() < 0.35 ? pickRandom(content.headgear) : null;
      a.headgearId = h?.id ?? null;
      a.headgearColorId = h ? pickRandom(colors('tecido')).id : null;
      render();
    });
    preview.addEventListener('click', () => { facing = (facing + 1) % FACINGS.length; });

    let frame = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const ctx = preview.getContext('2d')!;
      const c = cls();
      const look = resolveLook({ id: 'char.player', appearance: a, armorId: c.armorId, weaponId: c.weaponId, shieldId: c.shieldId }, content, items);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, preview.width, preview.height);
      ctx.fillStyle = '#4f7a3a';
      ctx.fillRect(0, 0, preview.width, preview.height);
      const t = (now - t0) / 1000;
      // A cada 4 s: anda 2,5 s e mostra o golpe da arma da classe.
      const cycle = t % 4;
      const pose = cycle < 2.5 ? { mode: 'walk' as const, t } : cycle < 3.2 ? { mode: 'attack' as const, p: (cycle - 2.5) / 0.7 } : { mode: 'idle' as const };
      ctx.setTransform(3.6, 0, 0, 3.6, preview.width / 2, preview.height - 28);
      drawCharacter(ctx, { ...look, height: 1 }, FACINGS[facing]!, pose, t, 0, 1.3);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    root.querySelector('.cr-start')!.addEventListener('click', () => {
      cancelAnimationFrame(frame);
      root.remove();
      resolve({ name: name.trim() || 'Viajante', classId, appearance: { ...a } });
    });
    render();
  });
}
