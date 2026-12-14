import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE } from '../src/core/world';
import {
  newGame,
  actor,
  command,
  tick,
  encode,
  decode,
  dayLength,
  day,
  boat,
  high,
  toll,
  water,
  price,
  stock,
  attrs,
  room,
  fair,
  type Game,
} from '../src/core/atlas/valley';
import { places, loc, pt, shore, trace, shortcut } from '../src/core/atlas/map';

const create = (role = 0) => newGame('Cauê', { ...DEFAULT_APPEARANCE }, role);
function ticks(s: Game, n: number) {
  for (let i = 0; i < n; i++) tick(s);
}
function at(s: Game, id: string) {
  const p = loc(id);
  s.hero = actor(p.x, p.y);
}
function guided(publish: boolean) {
  const s = create();
  command(s, { type: 'guide' });
  ticks(s, 400);
  expect(s.choose).toBe(true);
  command(s, { type: 'share', n: publish ? 1 : 0 });
  return s;
}

describe('Atlas • o vale', () => {
  it('alcança todos os lugares de partida e respeita o limite e a geografia do traçado', () => {
    for (const p of places) expect(trace(water(create()), shore, [p]), p.name).not.toBeNull();
    expect(shortcut([pt(35, 41)])?.some((p) => p.x === 35 && p.y === 41)).toBe(true);
    expect(shortcut([pt(41, 30)])).toBeNull();
    expect(shortcut([pt(6, 13)])).toBeNull();
  });
  it('salva a viagem em curso e continua igual depois de recarregar', () => {
    const s = create();
    command(s, { type: 'guide', points: [pt(35, 41)] });
    ticks(s, 67);
    expect(s.guide).toBe(true);
    const t = decode(encode(s))!;
    ticks(s, 450);
    ticks(t, 450);
    expect(s).toEqual(t);
    expect(t.coins).toBe(11);
    const before = encode(s);
    ticks(s, 10);
    expect(encode(s)).toBe(before);
    expect(decode('{"format":4}')).toBeNull();
    expect(decode('texto inválido')).toBeNull();
    expect(decode(null)).toBeNull();
  });
  it('faz a estrada com duas pessoas, mantém a memória e abre a banca de Rosa', () => {
    const s = guided(true);
    ticks(s, 2000);
    expect(s.users.sort()).toEqual(['Dita', 'Nilo']);
    expect(s.uses).toBe(4);
    expect(s.quota).toBe(4);
    expect(s.delivered).toBe(4);
    expect(stock(s)).toBe(4);
    expect(room(s)).toBe(0);
    expect(s.routeName).toBe('Caminho de Cauê');
    command(s, { type: 'rename', id: 'Estrada do Ipê' });
    command(s, { type: 'sign' });
    expect(s.public).toBe(false);
    expect(s.knows).toBe(true);
    command(s, { type: 'jump' });
    expect(s.routeName).toBe('Estrada do Ipê');
    expect(s.stall).toBe(true);
    at(s, 'raso');
    s.fish = 2;
    command(s, { type: 'stall' });
    command(s, { type: 'stall' });
    expect(s.coins).toBe(17);
    expect(s.fish).toBe(1);
  });
  it('mantém o segredo mesmo com quatro entregas, até a placa aparecer', () => {
    const s = guided(false);
    ticks(s, 2600);
    expect(s.users).toEqual(['Dita']);
    expect(s.uses).toBe(4);
    expect(s.knows).toBe(false);
    expect(s.routeName).toBe('');
    command(s, { type: 'jump' });
    command(s, { type: 'sign' });
    ticks(s, 1300);
    expect(s.knows).toBe(true);
    expect(s.routeName).toBe('Caminho de Cauê');
    expect(s.bridge).toBe('');
  });
  it('deixa Dita aceitar a proposta da Coroa se o jogador não intervier', () => {
    const s = create();
    command(s, { type: 'jump' });
    expect(day(s)).toBe(2);
    expect(s.stock).toBe(0);
    expect(price(s.stock)).toBe(0);
    command(s, { type: 'jump' });
    expect(s.bridge).toBe('Coroa');
    expect(toll(s)).toBe(2);
    command(s, { type: 'jump' });
    expect(high(s)).toBe(true);
    expect(s.stock).toBe(2);
    expect(s.traders[0]!.wheels).toBe(true);
    s.tick = 6 * dayLength;
    expect(toll(s)).toBe(0);
  });
  it('aceita uma alternativa no segundo dia e interrompe a oferta da Coroa', () => {
    const s = create();
    command(s, { type: 'jump' });
    at(s, 'cais');
    for (let i = 0; i < 2; i++) {
      command(s, { type: 'turno' });
      ticks(s, 70);
    }
    expect(boat(s)).toBe(true);
    command(s, { type: 'jump' });
    command(s, { type: 'jump' });
    expect(s.bridge).toBe('');
    expect(high(s)).toBe(true);
    expect(trace(water(s), shore, [loc('moinho')])?.some((p) => p.y === 41)).toBe(true);
    command(s, { type: 'jump' });
    expect(boat(s)).toBe(false);
  });
  it('fecha o raso na cheia e o reabre na baixa', () => {
    const s = create();
    s.tick = dayLength * 3;
    expect(trace(water(s), shore, [loc('moinho')])).toBeNull();
    command(s, { type: 'guide' });
    expect(s.guide).toBe(false);
    s.tick += dayLength;
    expect(trace(water(s), shore, [loc('moinho')])).not.toBeNull();
  });
  it('permite a ponte comunitária com a produção do bosque e o capital inicial', () => {
    const s = create();
    at(s, 'bosque');
    for (let i = 0; i < 4; i++) {
      command(s, { type: 'gather', id: 'lenha' });
      ticks(s, 40);
    }
    expect(s.wood).toBe(12);
    for (let i = 0; i < 6; i++) command(s, { type: 'saw' });
    expect(s.planks).toBe(6);
    at(s, 'ponte');
    command(s, { type: 'policy', id: 'livre' });
    ticks(s, 100);
    expect(s.bridge).toBe('Comunidade');
    expect(s.planks).toBe(0);
    expect(toll(s)).toBe(0);
  });
  it('cobra recursos e respeita a ocupação do terreno e a produção diária', () => {
    const s = create();
    at(s, 'vila');
    for (let i = 0; i < 3; i++) command(s, { type: 'buy', id: 'planks' });
    expect(s.coins).toBe(0);
    expect(s.planks).toBe(3);
    at(s, 'refugio');
    command(s, { type: 'build', n: 1, plot: 2 });
    ticks(s, 60);
    command(s, { type: 'build', n: 0, plot: 2 });
    ticks(s, 60);
    expect(s.plots).toEqual([2]);
    expect(s.building).toEqual([1]);
    expect(s.planks).toBe(0);
    command(s, { type: 'jump' });
    expect(s.coins).toBe(2);
  });
  it('permite aprender cura, recrutar Iara e concluir a história sem lutar', () => {
    const s = create(1);
    at(s, 'praca');
    for (let i = 0; i < 2; i++) {
      command(s, { type: 'gather', id: 'ervas' });
      ticks(s, 40);
    }
    expect(s.equipped).toContain('habilidade.toque_restaurador');
    command(s, { type: 'ally', n: 1 });
    expect(s.recruit[1]).toBe(true);
    at(s, 'ruinas');
    command(s, { type: 'spirit' });
    tick(s);
    expect(s.fragment).toBe(true);
    expect(s.feats).toEqual(['A voz de Ana']);
    expect(s.enemies[3]!.hp).toBe(0);
  });
  it('preserva o inventário pessoal e retorna à fogueira depois de uma derrota', () => {
    const s = create(2);
    s.building = [0];
    s.plots = [2];
    s.coins = 70;
    s.fish = 2;
    s.hp = 0;
    tick(s);
    expect(s.coins).toBe(63);
    expect(s.fish).toBe(2);
    expect(s.hero.x).toBe(loc('refugio').x);
    expect(s.hp).toBe(attrs(s).maxHp / 2);
  });
  it('dá a recompensa da feira uma vez por dia', () => {
    const s = create();
    s.tick = dayLength * 5;
    at(s, 'praca');
    s.fragment = true;
    expect(fair(s)).toBe(1);
    command(s, { type: 'festival' });
    command(s, { type: 'festival' });
    expect(s.coins).toBe(14);
  });
});

describe('Atlas • decisões de viagem', () => {
  it('faz o frete pessoal funcionar e libera uma reserva cancelada', () => {
    const s = create();
    command(s, { type: 'freight' });
    expect(s.quota).toBe(1);
    command(s, { type: 'cancel' });
    expect(s.quota).toBe(0);
    command(s, { type: 'freight' });
    command(s, { type: 'go', p: loc('moinho') });
    ticks(s, 340);
    command(s, { type: 'unload' });
    expect(s.delivered).toBe(1);
    expect(s.coins).toBe(9);
    expect(s.trade).toBe(false);
  });
  it('mantém Dita à vista em todas as classes e conclui a escolta na volta', () => {
    for (const role of [0, 1, 2]) {
      const s = create(role);
      command(s, { type: 'guide' });
      for (let i = 0; i < 300 && !s.choose; i++) {
        tick(s);
        const t = s.traders[0]!;
        expect(Math.hypot(s.hero.x - t.x, s.hero.y - t.y)).toBeLessThan(3.3);
      }
      expect(s.choose).toBe(true);
      command(s, { type: 'share', n: 0 });
      command(s, { type: 'escort' });
      ticks(s, 300);
      expect(s.escort).toBe(false);
      expect(s.coins).toBe(15);
      expect(s.feats).toContain('Guardião da estrada');
    }
  });
  it('mantém a simulação determinística durante um encontro e permite recuar', () => {
    const s = create(2);
    at(s, 'acampa');
    const other = decode(encode(s))!;
    for (const g of [s, other]) {
      command(g, { type: 'attack', n: 0 });
      ticks(g, 40);
      expect(g.enemies[0]!.hp).toBeLessThan(100);
      command(g, { type: 'retreat' });
      ticks(g, 160);
      expect(g.target).toBe(-1);
      expect(g.hero.x).toBe(loc('moinho').x);
    }
    expect(encode(s)).toBe(encode(other));
  });
});
