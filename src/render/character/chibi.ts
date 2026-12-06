/**
 * Personagens desenhados por código (TSC-ART-02 revisada): estilo chibi, sem pernas,
 * mãos flutuantes, formas simples, cores chapadas e contorno escuro grosso.
 * Unidades de desenho: 1 unidade ≈ 1 pixel do mundo; os pés (a sombra) ficam em (0, 0).
 * Nenhuma regra de jogo mora aqui.
 */
import type { Facing } from '../../core/world';

export type Trait = 'nenhum' | 'chifres' | 'orelhas' | 'presas';
export type TrunkKind = 'tunica' | 'couro_desgastado' | 'gibao' | 'malha';
export type EyeShape = 'redondo' | 'oval' | 'amendoado' | 'calmo' | 'firme';
export type HairShape = 'topete' | 'baguncado' | 'franja' | 'coque' | 'longo';
export type HeadShape = 'capuz' | 'capuz_pontudo' | 'chapeu' | 'faixa' | 'elmo';
export type WeaponShape = 'espada' | 'arco' | 'cajado' | 'machado' | 'adaga';
export type AttackStyle = 'golpe' | 'disparo' | 'conjurar' | 'soco';

/** Tudo que o desenho precisa, já em cores e formatos (sem IDs). */
export interface Look {
  skin: string;
  trait: Trait;
  eyes: EyeShape;
  hair: { shape: HairShape; color: string } | null;
  trunk: TrunkKind;
  cloth: string;
  head: { shape: HeadShape; color: string; hidesHair: boolean } | null;
  insignia: { shape: 'vertical' | 'diagonal'; color: string } | null;
  weapon: { shape: WeaponShape; attack: AttackStyle } | null;
  shield: { shape: string } | null;
  /** Altura visual (1 = padrão); só desenho. */
  height: number;
}

export type Pose = { mode: 'idle' } | { mode: 'walk'; t: number } | { mode: 'attack'; p: number };

/** Área que cabe qualquer personagem (arma, chifres, penacho), em unidades, com os pés na origem. */
export const CHAR_AREA = { width: 120, height: 96, originX: 60, originY: 74 } as const;

const OUT = '#1e1714';
const METAL = '#8e959c';
const BONE = '#ece2c8';
const HY = -30;
const HR = 10;
const TOP = -22;

let c: CanvasRenderingContext2D;
let LW = 1.3;

function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 1) { r *= f; g *= f; b *= f; } else { r += (255 - r) * (f - 1); g += (255 - g) * (f - 1); b += (255 - b) * (f - 1); }
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
}

/** Forma preenchida com contorno. */
function sh(path: () => void, fill: string): void {
  c.beginPath();
  path();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = LW;
  c.strokeStyle = OUT;
  c.stroke();
}
const circ = (x: number, y: number, r: number) => () => c.arc(x, y, r, 0, Math.PI * 2);

type View = 'front' | 'back' | 'side';

// ------------------------------------------------------------ tronco
function bodyPath(view: View): () => void {
  const w = view === 'side' ? 14 : 19, top = TOP, bot = -4, flare = 0.5;
  return () => {
    c.moveTo(-w * 0.36, top); c.quadraticCurveTo(0, top - 2.5, w * 0.36, top);
    c.quadraticCurveTo(w * 0.56, (top + bot) / 2, w * flare, bot - 3); c.quadraticCurveTo(w * 0.46, bot + 0.6, 0, bot + 0.6);
    c.quadraticCurveTo(-w * 0.46, bot + 0.6, -w * flare, bot - 3); c.quadraticCurveTo(-w * 0.56, (top + bot) / 2, -w * 0.36, top); c.closePath();
  };
}

function drawBody(L: Look, view: View): void {
  const p = bodyPath(view), top = TOP, bot = -4, side = view === 'side', front = view === 'front';
  const leather = L.trunk === 'gibao' ? '#7a4f2c' : '#5e4630';
  const base = L.trunk === 'malha' ? METAL : L.trunk === 'tunica' ? L.cloth : leather;
  c.beginPath(); p(); c.fillStyle = base; c.fill();
  c.save(); c.beginPath(); p(); c.clip();
  const belt = (col = '#5a3b22') => { c.fillStyle = col; c.fillRect(-13, -12.5, 26, 2.6); };
  switch (L.trunk) {
    case 'tunica':
      c.fillStyle = shade(L.cloth, 0.78); c.fillRect(-13, bot - 2.2, 26, 4); belt();
      if (front) { c.fillStyle = shade(L.cloth, 0.6); c.beginPath(); c.moveTo(-3, top - 1); c.lineTo(0, top + 4); c.lineTo(3, top - 1); c.fill(); }
      break;
    case 'gibao':
    case 'couro_desgastado': {
      const worn = L.trunk === 'couro_desgastado';
      c.fillStyle = shade(leather, 0.75); c.fillRect(-13, top - 2, 26, 4);
      if (front) {
        c.strokeStyle = shade(leather, 0.55); c.lineWidth = 0.9; c.beginPath(); c.moveTo(0, top + 1); c.lineTo(0, -13); c.stroke();
        for (let y = top + 3; y < -13; y += 2.6) { c.beginPath(); c.moveTo(-1.4, y); c.lineTo(1.4, y + 1.2); c.stroke(); }
      }
      if (worn) { // remendos de couro mais claro
        c.fillStyle = shade(leather, 1.25); c.fillRect(side ? -4 : -7, top + 3, 3.4, 3); c.fillRect(side ? 1 : 3.5, -18, 3, 2.6);
        c.strokeStyle = shade(leather, 0.5); c.lineWidth = 0.6; c.strokeRect(side ? -4 : -7, top + 3, 3.4, 3);
      }
      c.fillStyle = shade(L.cloth, 0.95); c.fillRect(-13, -8, 26, 7); // pano de baixo: na cor do tecido
      belt('#3d2817');
      if (view !== 'back') { c.fillStyle = worn ? '#8a8a7a' : '#c9a44a'; c.fillRect(side ? 2 : -1.6, -12.8, 3.2, 3.2); }
      break;
    }
    case 'malha':
      c.fillStyle = shade(METAL, 0.8);
      for (let y = top; y < bot; y += 2.4) for (let x = -12 + ((y / 2.4) % 2 ? 1.2 : 0); x < 12; x += 2.4) c.fillRect(x, y, 1, 1);
      c.fillStyle = L.cloth; if (side) c.fillRect(1.5, top - 2, 4.5, bot - top + 4); else c.fillRect(-4.2, top - 2, 8.4, bot - top + 4); // tabardo
      c.fillStyle = shade(L.cloth, 0.75); if (side) c.fillRect(1.5, bot - 2, 4.5, 3); else c.fillRect(-4.2, bot - 2, 8.4, 3);
      belt('#3d2817');
      break;
  }
  if (L.insignia) {
    const col = L.insignia.color;
    c.fillStyle = col;
    if (L.insignia.shape === 'vertical') {
      if (side) c.fillRect(0.5, top - 2, 6.5, bot - top + 4); else c.fillRect(-5, top - 2, 10, bot - top + 4);
      c.fillStyle = shade(col, 0.75); if (side) c.fillRect(0.5, bot - 2.5, 6.5, 3); else c.fillRect(-5, bot - 2.5, 10, 3);
    } else {
      c.beginPath();
      if (side) { c.moveTo(-8, top - 1); c.lineTo(-2, top - 1); c.lineTo(8, -8); c.lineTo(2, -6); }
      else { const s = front ? 1 : -1; c.moveTo(-10 * s, top - 2); c.lineTo(-4 * s, top - 2); c.lineTo(11 * s, -9); c.lineTo(11 * s, -2); }
      c.closePath(); c.fill();
    }
  }
  c.restore();
  c.beginPath(); p(); c.lineWidth = LW; c.strokeStyle = OUT; c.stroke();
}

// ------------------------------------------------------------ cabeça
function drawEyes(L: Look, view: View, dx: number): void {
  if (view === 'back') return;
  const pts = view === 'front' ? [-3.6 + dx, 3.6 + dx] : [5 + dx];
  c.fillStyle = '#2a1d18';
  c.strokeStyle = '#2a1d18';
  for (const x of pts) {
    const y = HY + 1.8;
    c.beginPath();
    switch (L.eyes) {
      case 'redondo': c.arc(x, y, 1.45, 0, Math.PI * 2); c.fill(); break;
      case 'oval': c.ellipse(x, y, 1.25, 1.8, 0, 0, Math.PI * 2); c.fill(); break;
      case 'amendoado': c.ellipse(x, y, 1.7, 1.15, view === 'front' ? (x < 0 ? -0.25 : 0.25) : 0, 0, Math.PI * 2); c.fill(); break;
      case 'calmo': c.lineWidth = 1; c.arc(x, y - 0.6, 1.5, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); break;
      case 'firme': c.moveTo(x - 1.5, y - 0.7); c.lineTo(x + 1.5, y - 1.3); c.lineTo(x + 1.4, y + 1.4); c.lineTo(x - 1.4, y + 1.4); c.closePath(); c.fill(); break;
    }
  }
}

function drawHairBack(L: Look, view: View): void {
  if (!L.hair || L.hair.shape !== 'longo' || L.head?.hidesHair) return;
  if (view === 'front') sh(() => { c.roundRect(-HR - 1.5, HY - 3, 2 * HR + 3, 15, 4); }, L.hair.color);
  if (view === 'side') sh(() => { c.roundRect(-HR - 1.2, HY - 3, 8, 15, 4); }, L.hair.color);
}

function drawHair(L: Look, view: View): void {
  if (!L.hair) return;
  const col = L.hair.color, r = HR + 1, s = L.hair.shape;
  if (view === 'front') {
    sh(() => {
      c.arc(0, HY, r, Math.PI * 1.02, Math.PI * 1.98);
      if (s === 'franja') { c.lineTo(r - 0.5, HY - 1.5); c.lineTo(-r + 0.5, HY - 1.5); }
      else if (s === 'baguncado') { c.lineTo(r - 0.3, HY - 0.5); c.lineTo(7, HY - 4); c.lineTo(4.5, HY - 1.5); c.lineTo(1.5, HY - 5.5); c.lineTo(-1.5, HY - 2); c.lineTo(-4.5, HY - 5); c.lineTo(-7, HY - 1.8); c.lineTo(-r + 0.3, HY - 0.5); }
      else if (s === 'coque') { c.quadraticCurveTo(4, HY - 6, -r + 0.5, HY - 1.5); }
      else { c.lineTo(r - 0.5, HY - 1); c.lineTo(5.5, HY - 4.5); c.lineTo(2, HY - 2.5); c.lineTo(-2, HY - 5.5); c.lineTo(-6, HY - 2.8); c.lineTo(-r + 0.5, HY - 1); }
      c.closePath();
    }, col);
    if (s === 'baguncado') sh(() => { c.moveTo(-3, HY - r + 0.5); c.lineTo(-1, HY - r - 3.5); c.lineTo(1.5, HY - r + 0.2); c.closePath(); }, col);
  } else if (view === 'back') {
    sh(() => { c.arc(0, HY, r, Math.PI * 0.88, Math.PI * 2.12); c.closePath(); }, col);
    if (s === 'longo') sh(() => { c.roundRect(-r + 0.5, HY, 2 * r - 1, 13, 4); }, col);
  } else {
    sh(() => { c.arc(0, HY, r, Math.PI * 0.72, Math.PI * 1.9); c.lineTo(4, HY - (s === 'franja' ? 2 : 4)); c.lineTo(0.5, HY - 1.5); c.lineTo(-2, HY + 3); c.closePath(); }, col);
  }
  if (s === 'coque' && L.head?.shape !== 'chapeu') {
    const bx = view === 'side' ? -6 : 0, by = view === 'side' ? HY - 8 : HY - r - 1.5;
    sh(circ(bx, by, 4), col);
  }
}

function drawHead(L: Look, view: View): void {
  const h = L.head;
  if (h && (h.shape === 'capuz' || h.shape === 'capuz_pontudo')) {
    if (h.shape === 'capuz_pontudo') {
      const tx = view === 'side' ? -9 : 0, ty = HY - HR - 9;
      sh(() => { c.moveTo(-6 + (view === 'side' ? -1 : 0), HY - HR + 1); c.quadraticCurveTo(tx * 0.6, HY - HR - 3, tx, ty); c.quadraticCurveTo(4 + tx * 0.3, HY - HR - 2, 6, HY - HR + 1.5); c.closePath(); }, h.color);
    }
    if (view === 'back') sh(() => { c.arc(0, HY, HR + 2.6, Math.PI * 0.75, Math.PI * 2.25); c.lineTo(5, HY + 15); c.lineTo(-5, HY + 15); c.closePath(); }, h.color);
    else { sh(circ(0, HY, HR + 2.6), h.color); sh(circ(view === 'side' ? 3.5 : 0, HY + 1.6, 7), L.skin); drawEyes(L, view, view === 'side' ? -1 : 0); }
    return;
  }
  sh(circ(0, HY, HR), L.skin);
  drawEyes(L, view, 0);
  if (!h?.hidesHair) drawHair(L, view);
  if (!h) return;
  if (h.shape === 'elmo') {
    const r = HR + 1.6;
    if (view === 'front') { sh(() => { c.arc(0, HY, r, Math.PI, Math.PI * 2); c.lineTo(r, HY + 1); c.lineTo(-r, HY + 1); c.closePath(); }, METAL); sh(() => { c.rect(-1.1, HY + 1, 2.2, 4.5); }, METAL); }
    else if (view === 'back') sh(() => { c.arc(0, HY, r, Math.PI * 0.82, Math.PI * 2.18); c.closePath(); }, METAL);
    else sh(() => { c.arc(0, HY, r, Math.PI * 0.7, Math.PI * 2); c.lineTo(r, HY + 1); c.lineTo(-1, HY + 1); c.lineTo(-r + 1, HY + 6); c.closePath(); }, METAL);
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1; c.beginPath(); c.arc(0, HY, r - 2.5, Math.PI * 1.2, Math.PI * 1.45); c.stroke();
  } else if (h.shape === 'faixa') {
    c.save(); c.beginPath(); c.arc(0, HY, HR + 1.2, 0, Math.PI * 2); c.clip(); c.fillStyle = h.color; c.fillRect(-14, HY - 7, 28, 5); c.restore();
    c.strokeStyle = OUT; c.lineWidth = LW * 0.6; c.beginPath(); c.moveTo(-HR + 1, HY - 7); c.lineTo(HR - 1, HY - 7); c.moveTo(-HR, HY - 2); c.lineTo(HR, HY - 2); c.stroke();
    if (view !== 'front') { const kx = view === 'side' ? -HR : 2; sh(() => { c.moveTo(kx, HY - 4); c.lineTo(kx - 5, HY + 2); c.lineTo(kx - 2, HY + 2.5); c.closePath(); }, h.color); }
  } else if (h.shape === 'chapeu') {
    sh(() => { c.ellipse(0, HY - 4, view === 'side' ? 14 : 16, 4.2, 0, 0, Math.PI * 2); }, h.color);
    sh(() => { c.moveTo(-7, HY - 5); c.quadraticCurveTo(-7.5, HY - 14, 0, HY - 14.5); c.quadraticCurveTo(7.5, HY - 14, 7, HY - 5); c.quadraticCurveTo(0, HY - 3.5, -7, HY - 5); c.closePath(); }, shade(h.color, 0.93));
    c.fillStyle = shade(h.color, 0.6); c.beginPath(); c.moveTo(-7, HY - 7); c.quadraticCurveTo(0, HY - 5.6, 7, HY - 7); c.lineTo(7, HY - 5); c.quadraticCurveTo(0, HY - 3.5, -7, HY - 5); c.closePath(); c.fill();
  }
}

/** Traço da raça por cima da cabeça e do equipamento (chifres atravessam, orelhas saem pelos lados). */
function drawRace(L: Look, view: View): void {
  if (L.trait === 'chifres') {
    const horn = (sx: number, back: boolean) => sh(() => { c.moveTo(sx * 4.2, HY - HR + 2.5); c.quadraticCurveTo(sx * (back ? 9 : 10.5), HY - HR - 1, sx * (back ? 7.5 : 9.5), HY - HR - 8); c.quadraticCurveTo(sx * (back ? 6 : 7.5), HY - HR - 3, sx * 1.2, HY - HR + 4.5); c.closePath(); }, BONE);
    if (view === 'side') sh(() => { c.moveTo(-1, HY - HR + 2); c.quadraticCurveTo(-8, HY - HR - 1, -8.5, HY - HR - 8.5); c.quadraticCurveTo(-5, HY - HR - 3, 2.5, HY - HR + 4); c.closePath(); }, BONE);
    else { horn(-1, view === 'back'); horn(1, view === 'back'); }
  } else if (L.trait === 'orelhas') {
    const ear = (sx: number) => sh(() => { c.moveTo(sx * (HR - 1.5), HY - 1); c.quadraticCurveTo(sx * (HR + 5), HY - 3, sx * (HR + 9), HY - 8); c.quadraticCurveTo(sx * (HR + 4), HY + 2.5, sx * (HR - 1.5), HY + 3.5); c.closePath(); }, L.skin);
    if (view === 'side') sh(() => { c.moveTo(-2, HY); c.quadraticCurveTo(-7, HY - 2, -12, HY - 7.5); c.quadraticCurveTo(-8, HY + 3, -1.5, HY + 4); c.closePath(); }, L.skin);
    else { ear(-1); ear(1); }
  } else if (L.trait === 'presas' && view !== 'back') {
    const tusk = (x: number) => sh(() => { c.moveTo(x - 1.5, HY + 8); c.lineTo(x + 1.5, HY + 8); c.lineTo(x + 0.7, HY + 3.4); c.closePath(); }, BONE);
    if (view === 'side') tusk(6.2); else { tusk(-3.6); tusk(3.6); }
  }
}

// ------------------------------------------------------------ mãos e equipamento
function drawWeapon(shape: WeaponShape, pull: number): void {
  switch (shape) {
    case 'espada': sh(() => { c.rect(-3, -1.1, 6, 2.2); }, '#5a3b22'); sh(() => { c.rect(3, -4, 2, 8); }, '#b08a3e'); sh(() => { c.moveTo(5, -1.7); c.lineTo(20, -1.7); c.lineTo(23.5, 0); c.lineTo(20, 1.7); c.lineTo(5, 1.7); c.closePath(); }, '#d4d9de'); break;
    case 'adaga': sh(() => { c.rect(-2.5, -1, 5, 2); }, '#5a3b22'); sh(() => { c.rect(2.5, -2.8, 1.6, 5.6); }, METAL); sh(() => { c.moveTo(4, -1.5); c.lineTo(10.5, -1.2); c.lineTo(13, 0); c.lineTo(10.5, 1.2); c.lineTo(4, 1.5); c.closePath(); }, '#d4d9de'); break;
    case 'machado': sh(() => { c.rect(-4, -1.1, 22, 2.2); }, '#6b4a2a'); sh(() => { c.moveTo(12, -1); c.lineTo(13, -7.5); c.quadraticCurveTo(17, -8, 19, -6.5); c.lineTo(18, -1); c.closePath(); }, '#b9bfc5'); break;
    case 'cajado': sh(() => { c.rect(-10, -1.2, 36, 2.4); }, '#5e4128'); c.fillStyle = `rgba(170,120,255,${0.3 + pull * 0.5})`; c.beginPath(); c.arc(28, 0, 6 + pull * 5, 0, Math.PI * 2); c.fill(); sh(circ(28, 0, 3.4), '#9b6cf0'); break;
    case 'arco': {
      c.lineWidth = 0.9; c.strokeStyle = '#e8e0cc'; c.beginPath(); c.moveTo(0, -12.5); c.lineTo(-pull, 0); c.lineTo(0, 12.5); c.stroke();
      if (pull > 0.5) { sh(() => { c.rect(-pull, -0.7, 15, 1.4); }, '#c9a26a'); sh(() => { c.moveTo(14 - pull, -2); c.lineTo(18 - pull, 0); c.lineTo(14 - pull, 2); c.closePath(); }, '#c9ced3'); }
      c.beginPath(); c.moveTo(0, -12.5); c.quadraticCurveTo(9, 0, 0, 12.5); c.lineWidth = LW + 2.6; c.strokeStyle = OUT; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#8a5a2e'; c.stroke();
      break;
    }
  }
}

function drawHand(x: number, y: number, L: Look): void {
  sh(circ(x, y, 3.3), L.trunk === 'malha' ? shade(METAL, 0.9) : L.skin);
}

function drawShield(x: number, y: number, L: Look, view: View): void {
  if (!L.shield) return;
  const wood = '#7a5532';
  if (view === 'back') { sh(circ(x, y, 7), '#6b4a2a'); c.strokeStyle = shade('#6b4a2a', 0.7); c.lineWidth = 1; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.stroke(); return; }
  c.save(); c.translate(x, y); c.scale(view === 'side' ? 0.55 : 1, 1);
  if (L.shield.shape === 'madeira') {
    sh(circ(0, 0, 7.2), wood); c.strokeStyle = shade(wood, 0.65); c.lineWidth = 0.9;
    c.beginPath(); c.moveTo(-2.4, -6.8); c.lineTo(-2.4, 6.8); c.moveTo(2.4, -6.8); c.lineTo(2.4, 6.8); c.stroke(); sh(circ(0, 0, 1.8), METAL);
  } else {
    sh(circ(0, 0, 7.2), METAL); sh(circ(0, 0, 5.6), L.insignia?.color ?? '#8a3b34'); sh(circ(0, 0, 1.8), METAL);
  }
  c.restore();
}

const ease = { out: (k: number) => 1 - (1 - k) * (1 - k), in: (k: number) => k * k * k, io: (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2) };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const POSE: Record<View, { w: [number, number]; o: [number, number]; ang: number; dir: number; aim: number }> = {
  front: { w: [-12, -12], o: [12, -12], ang: -Math.PI * 0.62, dir: 1, aim: Math.PI * 0.5 },
  back: { w: [12, -12], o: [-12, -12], ang: -Math.PI * 0.38, dir: -1, aim: -Math.PI * 0.5 },
  side: { w: [6, -12], o: [-5, -13], ang: -Math.PI * 0.3, dir: 1, aim: 0 },
};

/**
 * Desenha um personagem com os pés em (0, 0) do contexto atual.
 * @param time segundos (só para respirar parado); @param phase desencontra NPCs; @param lineWidth contorno em unidades.
 */
export function drawCharacter(ctx: CanvasRenderingContext2D, L: Look, facing: Facing, pose: Pose, time: number, phase: number, lineWidth = 1.3): void {
  c = ctx;
  LW = lineWidth;
  c.lineJoin = 'round';
  const view: View = facing === 'left' || facing === 'right' ? 'side' : facing;
  const P = POSE[view];
  const walking = pose.mode === 'walk';
  const ph = walking ? pose.t * 2 * Math.PI * 1.7 : 0;
  const bob = walking ? Math.abs(Math.sin(ph)) * 2.4 : Math.sin(time * 2.1 + phase) * 0.5;
  const swing = walking ? Math.sin(ph) : 0;
  const tilt = walking ? Math.sin(ph) * 0.05 : 0;
  const style: AttackStyle = L.weapon ? L.weapon.attack : 'soco';
  let ang = style === 'disparo' ? (view === 'side' ? -0.1 : P.aim - P.dir * 0.5) : style === 'soco' ? P.aim : P.ang;
  const idle = ang;
  let lean = view === 'side' && walking ? 0.07 : 0, reach = 0, pull = 0, arrow = -1;
  if (pose.mode === 'attack') {
    const p = Math.min(1, Math.max(0, pose.p));
    if (style === 'golpe') {
      const raised = idle - 0.55 * P.dir, strike = idle + 1.9 * P.dir;
      if (p < 0.38) { const k = ease.out(p / 0.38); ang = lerp(idle, raised, k); lean -= 0.07 * k; reach = -2.5 * k; }
      else if (p < 0.52) { const k = ease.in((p - 0.38) / 0.14); ang = lerp(raised, strike, k); lean += lerp(-0.07, 0.13, k); reach = lerp(-2.5, 5, k); }
      else { const k = ease.io((p - 0.52) / 0.48); ang = lerp(strike, idle, k); lean += lerp(0.13, 0, k); reach = lerp(5, 0, k); }
    } else if (style === 'soco') {
      if (p < 0.35) { const k = ease.out(p / 0.35); reach = -3 * k; lean -= 0.05 * k; }
      else if (p < 0.5) { const k = ease.in((p - 0.35) / 0.15); reach = lerp(-3, 6, k); lean += lerp(-0.05, 0.12, k); }
      else { const k = ease.io((p - 0.5) / 0.5); reach = lerp(6, 0, k); lean += lerp(0.12, 0, k); }
    } else if (style === 'disparo') {
      if (p < 0.6) pull = ease.out(p / 0.6) * 6; else { reach = lerp(-1.5, 0, (p - 0.6) / 0.4); if (p < 0.85) arrow = (p - 0.6) / 0.25; }
    } else {
      const k = p < 0.4 ? ease.out(p / 0.4) : p < 0.6 ? 1 : 1 - ease.io((p - 0.6) / 0.4);
      ang = lerp(idle, -Math.PI * 0.5, k); reach = 2 * k; pull = k;
    }
  }

  c.save();
  c.scale(L.height, L.height);
  c.fillStyle = 'rgba(0,0,0,0.26)'; c.beginPath(); c.ellipse(0, 0, 10.5 - bob * 0.5, 3.4, 0, 0, Math.PI * 2); c.fill();
  if (facing === 'left') c.scale(-1, 1);
  c.rotate(tilt + (view === 'side' ? lean : lean * 0.5 * P.dir));
  c.translate(0, -2.5 - bob);
  const hs = view === 'side' ? [swing * 4.5, 0] : [0, swing * 2];
  const breath = walking ? 0 : Math.sin(time * 2.2 + phase) * 0.7;
  const wx = P.w[0] + hs[0]! + Math.cos(ang) * reach, wy = P.w[1] + hs[1]! + breath + Math.sin(ang) * reach;
  let ox = P.o[0] - hs[0]!, oy = P.o[1] - hs[1]! + breath;
  // Arco: ao atirar, a outra mão vai até a corda e puxa (as duas mãos no arco).
  const drawing = style === 'disparo' && pose.mode === 'attack' && pose.p < 0.62;
  if (drawing) {
    const back = 1.5 + pull;
    ox = wx - Math.cos(ang) * back;
    oy = wy - Math.sin(ang) * back;
  }
  const weaponHand = () => {
    if (L.weapon) {
      c.save(); c.translate(wx, wy); c.rotate(ang); drawWeapon(L.weapon.shape, pull);
      if (arrow >= 0) { const d = 18 + arrow * 60; c.globalAlpha = 1 - arrow; sh(() => { c.rect(d, -0.7, 14, 1.4); }, '#c9a26a'); c.globalAlpha = 1; }
      c.restore();
    }
    drawHand(wx, wy, L);
  };
  const offHand = () => { drawHand(ox, oy, L); drawShield(ox + (view === 'front' ? 2 : view === 'back' ? -2 : -1), oy + 1, L, view); };
  if (view === 'back') { weaponHand(); offHand(); }
  if (view === 'side' && !drawing) offHand();
  drawHairBack(L, view);
  drawBody(L, view);
  drawHead(L, view);
  drawRace(L, view);
  if (view === 'front') { if (drawing) { weaponHand(); offHand(); } else { offHand(); weaponHand(); } }
  if (view === 'side') { weaponHand(); if (drawing) offHand(); }
  c.restore();
}
