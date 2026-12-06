import type { Loadout } from '../core/appearance';
import type { Appearance, Facing } from '../core/world';
import type { CharacterArt } from '../render/character/charArt';
import type { AppearanceContent, ItemDef } from '../schemas/content';

export interface CreatorResult {
  name: string;
  appearance: Appearance;
  loadout: Loadout;
}

const FACINGS: Facing[] = ['front', 'right', 'back', 'left'];

/**
 * Tela de criação de personagem (HTML por cima do jogo).
 * Só monta a aparência com IDs dos dados; quem cria o mundo é o main.
 */
export function openCreator(art: CharacterArt, content: AppearanceContent, items: ItemDef[], initial: Appearance): Promise<CreatorResult> {
  return new Promise((resolve) => {
    const a: Appearance = { ...initial };
    const loadout: Loadout = { weaponId: 'arma.espada_ferro', shieldId: null };
    let facing = 0;
    let walking = true;
    const root = document.createElement('div');
    root.id = 'creator';
    root.innerHTML = `
      <div class="cr-head"><h1>Novo personagem</h1><p>Toque no boneco para girar.</p></div>
      <canvas class="cr-preview" width="360" height="300"></canvas>
      <div class="cr-body"></div>
      <div class="cr-foot"><button class="cr-random">Sortear</button><button class="cr-start">Começar</button></div>`;
    document.body.appendChild(root);
    const preview = root.querySelector<HTMLCanvasElement>('.cr-preview')!;
    const body = root.querySelector<HTMLDivElement>('.cr-body')!;
    const colors = (group: string) => content.colors.filter((c) => c.group === group);

    const row = (label: string, build: (el: HTMLDivElement) => void) => {
      const sec = document.createElement('div');
      sec.className = 'cr-sec';
      sec.innerHTML = `<div class="cr-lbl">${label}</div>`;
      const el = document.createElement('div');
      el.className = 'cr-row';
      build(el);
      sec.appendChild(el);
      body.appendChild(sec);
    };
    const button = (el: HTMLElement, text: string, on: boolean, click: () => void, disabled = false) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.className = on ? 'on' : '';
      b.disabled = disabled;
      b.addEventListener('click', () => { click(); render(); });
      el.appendChild(b);
    };
    const swatches = (el: HTMLElement, group: string, get: () => string, set: (id: string) => void) => {
      for (const c of colors(group)) {
        const b = document.createElement('button');
        b.className = 'sw' + (get() === c.id ? ' on' : '');
        b.style.background = c.hex;
        b.title = c.name;
        b.setAttribute('aria-label', c.name);
        b.addEventListener('click', () => { set(c.id); render(); });
        el.appendChild(b);
      }
    };

    function render(): void {
      body.innerHTML = '';
      row('Corpo', (el) => content.bodies.forEach((b) => button(el, b.name, a.bodyId === b.id, () => (a.bodyId = b.id))));
      row('Pele', (el) => swatches(el, 'pele', () => a.skinColorId, (id) => (a.skinColorId = id)));
      row('Olhos', (el) => content.eyes.forEach((e) => button(el, e.name, a.eyesId === e.id, () => (a.eyesId = e.id))));
      row('Cabelo', (el) => {
        button(el, 'Sem', a.hairId === null, () => (a.hairId = null));
        content.hair.forEach((h) => button(el, h.name, a.hairId === h.id, () => (a.hairId = h.id)));
      });
      row('Cor do cabelo', (el) => swatches(el, 'cabelo', () => a.hairColorId, (id) => (a.hairColorId = id)));
      row('Roupa', (el) => content.outfits.filter((o) => !o.exclusive).forEach((o) => button(el, o.name, a.outfitId === o.id, () => (a.outfitId = o.id))));
      row('Cor da roupa (só o tecido)', (el) => swatches(el, 'tecido', () => a.clothColorId, (id) => (a.clothColorId = id)));
      row('Cor do sapato', (el) => swatches(el, 'sapato', () => a.shoeColorId, (id) => (a.shoeColorId = id)));
      const weapons = items.filter((i): i is Extract<ItemDef, { slot: 'arma' }> => i.slot === 'arma');
      const twoHanded = weapons.find((w) => w.id === loadout.weaponId)?.hands === 2;
      row('Arma (teste da E1)', (el) => {
        button(el, 'Sem', loadout.weaponId === null, () => (loadout.weaponId = null));
        weapons.forEach((w) => button(el, w.name, loadout.weaponId === w.id, () => {
          loadout.weaponId = w.id;
          if (w.hands === 2) loadout.shieldId = null;
        }));
      });
      row(twoHanded ? 'Escudo (arma de duas mãos: sem escudo)' : 'Escudo (teste da E1)', (el) => {
        button(el, 'Sem', loadout.shieldId === null, () => (loadout.shieldId = null));
        items.filter((i) => i.slot === 'escudo').forEach((s) => button(el, s.name, loadout.shieldId === s.id, () => (loadout.shieldId = s.id), twoHanded));
      });
    }

    const pickRandom = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
    root.querySelector('.cr-random')!.addEventListener('click', () => {
      a.bodyId = pickRandom(content.bodies).id;
      a.skinColorId = pickRandom(colors('pele')).id;
      a.eyesId = pickRandom(content.eyes).id;
      a.hairId = pickRandom(content.hair).id;
      a.hairColorId = pickRandom(colors('cabelo')).id;
      a.outfitId = pickRandom(content.outfits.filter((o) => !o.exclusive)).id;
      a.clothColorId = pickRandom(colors('tecido')).id;
      a.shoeColorId = pickRandom(colors('sapato')).id;
      render();
    });
    preview.addEventListener('click', () => { facing = (facing + 1) % FACINGS.length; });

    let frame = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const ctx = preview.getContext('2d')!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, preview.width, preview.height);
      ctx.fillStyle = '#4f7a3a';
      ctx.fillRect(0, 0, preview.width, preview.height);
      ctx.setTransform(1, 0, 0, 1, preview.width / 2, preview.height - 24);
      art.draw(ctx, { appearance: a, weaponId: loadout.weaponId, shieldId: loadout.shieldId, facing: FACINGS[facing]!, pose: walking ? { mode: 'walk', t: (now - t0) / 1000 } : { mode: 'idle' } });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    walking = true;

    root.querySelector('.cr-start')!.addEventListener('click', () => {
      cancelAnimationFrame(frame);
      root.remove();
      resolve({ name: 'Viajante', appearance: { ...a }, loadout: { ...loadout } });
    });
    render();
  });
}
