import { loc, shore, mill, pt, trace, dist, shortcut, type P } from './map';
import { Rng, seedRng } from '../rng';
import { derivedStats, attackInterval, physicalDamage } from '../stats';
import { equipmentArmor } from '../character';
import type { Appearance, Facing, Attributes } from '../world';
import { loadContent } from '../../data/content';

export const content = loadContent();
export const jobs = content.classes.filter((c) => c.selectable);
export const dayLength = 4800;
export const buildings = [
  ['Fogueira', 'Volte para o refúgio ao ser resgatado.', 2, 0, 'fire'],
  ['Abrigo', 'Rende 2 moedas por noite de hospedagem.', 3, 0, 'house'],
  ['Depósito', 'Dobra a reserva diária de recursos do bosque.', 3, 0, 'bag'],
  ['Oficina', 'Serra tábuas de graça e faz armaduras.', 4, 2, 'hammer'],
  ['Banca', 'Vende até dois peixes por dia aos viajantes.', 2, 0, 'coins'],
  ['Cais', 'Travessia de balsa permanente, mesmo em cheia.', 5, 2, 'boat'],
  ['Sino', 'Chama o grupo ao abrigo e prevê cheias.', 2, 1, 'bell'],
] as const;
export const fairs = ['Tecelãs da Serra', 'Famílias da Água', 'Pedreiros do Sal', 'Feirantes do Lago'];
export const skills = ['Estrada', 'Ofício', 'Guarda', 'Arcano'];
export const posture = ['Defensiva', 'Agressiva', 'Passiva'];
export const enemyNames = ['Bandido', 'Bandido', 'Saqueador', 'Espírito'];
export const villagers = ['Nilo', 'Iara', 'Boro', 'Téo', 'Rosa', 'Dário', 'Mara'];
export function actor(x: number, y: number) {
  return { x, y, old: pt(x, y), path: [] as P[], face: 'front' as Facing, swing: 0, hit: 0 };
}
export type Actor = ReturnType<typeof actor>;
function enemy(x: number, y: number, hp: number) {
  return { ...actor(x, y), home: pt(x, y), hp, max: hp, cool: 10, stun: 0, burn: 0, chase: false, slow: 0 };
}
export function newGame(name: string, appearance: Appearance, role: number, seed = 73) {
  const j = jobs[role]!,
    stats = derivedStats(j.attributes!, equipmentArmor(content.items, j.armorId, j.shieldId));
  return {
    format: 4,
    seed,
    rng: seedRng(seed),
    tick: 0,
    name,
    appearance,
    role,
    stats: { ...j.attributes! },
    points: 0,
    hero: actor(34, 31),
    hp: stats.maxHp,
    mp: stats.maxMana,
    guard: 0,
    cool: 0,
    spell: [0, 0, 0, 0, 0, 0],
    lastHit: -200,
    stance: 0,
    hold: false,
    target: -1,
    flight: 0,
    enemies: [enemy(61, 13, 100), enemy(67, 15, 100), enemy(65, 10, 92), enemy(66, 47, 108)],
    people: [
      [21, 24],
      [23, 25],
      [34, 28],
      [37, 40],
      [19, 23],
      [27, 20],
      [52, 31],
    ].map(([x, y]) => ({ ...actor(x!, y!), home: pt(x!, y!) })),
    recruit: [false, false],
    favor: [0, 0],
    skill: [0, 0, 0, 0],
    earned: [0, 0, 0, 0],
    feats: [] as string[],
    box: false,
    tile: false,
    fragment: false,
    armor: false,
    coins: 6,
    wood: 0,
    stone: 0,
    planks: 0,
    fish: 0,
    meds: 1,
    food: 1,
    visits: [] as string[],
    stock: 2,
    delivered: 0,
    quota: 0,
    bridge: '',
    taxEnd: 0,
    boatEnd: 0,
    building: [] as number[],
    plots: [] as number[],
    route: [] as P[],
    public: false,
    knows: false,
    uses: 0,
    users: [] as string[],
    routeName: '',
    lastUse: 0,
    stall: false,
    visitStall: 0,
    roadNotice: false,
    guide: false,
    choose: false,
    arrive: '',
    escort: false,
    trade: false,
    turns: 0,
    fairDay: 0,
    fairRewards: [] as number[],
    traders: [
      {
        ...actor(36, 30),
        name: 'Dita',
        cargo: 0,
        leg: '',
        reason: 'A ponte caiu',
        next: 100,
        wheels: true,
        kind: '',
      },
      {
        ...actor(21, 24),
        name: 'Nilo',
        cargo: 0,
        leg: '',
        reason: 'Esperando um caminho',
        next: 240,
        wheels: false,
        kind: '',
      },
    ],
    journal: ['Dia 1   /   Você chegou ao Vale dos Exilados.'],
    journalId: 0,
    work: '',
    workTicks: 0,
    workMax: 0,
    workArg: 0,
    workPlot: 0,
    order: '',
    known: [...j.abilities],
    equipped: [...j.abilities],
  };
}
export type Game = ReturnType<typeof newGame>;
export const day = (s: Game) => 1 + Math.floor(s.tick / dayLength);
export const high = (s: Game) => day(s) % 4 === 0;
export const boat = (s: Game) => s.boatEnd > day(s) || s.building.includes(5);
export const water = (s: Game) => ({ high: high(s), boat: boat(s), bridge: !!s.bridge });
export const toll = (s: Game) => (s.taxEnd > day(s) ? 2 : 0);
export const stock = (s: Game) => Math.max(0, s.stock + s.delivered - 2);
export const price = (num: number) => (num === 0 ? 0 : num <= 1 ? 8 : num < 5 ? 5 : 3);
export const fair = (s: Game) => ([6, 7].includes(day(s) % 8) ? (Math.floor(day(s) / 8) + s.seed) % 4 : -1);
export const attrs = (s: Game) =>
  derivedStats(
    s.stats,
    equipmentArmor(
      content.items,
      s.armor ? 'armadura.malha' : jobs[s.role]!.armorId,
      jobs[s.role]!.shieldId,
    ),
  );
export const combat = (s: Game) => s.enemies.some((e) => e.hp > 0 && e.chase) || s.tick - s.lastHit < 100;
export const step = (a: Actor, speed: number) => {
  a.old = pt(a.x, a.y);
  a.swing = Math.max(0, a.swing - 1);
  a.hit = Math.max(0, a.hit - 1);
  const p = a.path[0];
  if (!p) return;
  const d = dist(p, a);
  if (d > 0.01) face(a, p);
  if (d <= speed) {
    a.x = p.x;
    a.y = p.y;
    a.path.shift();
  } else {
    a.x += ((p.x - a.x) * speed) / d;
    a.y += ((p.y - a.y) * speed) / d;
  }
};
function face(a: Actor, p: P) {
  a.face =
    Math.abs(p.x - a.x) > Math.abs(p.y - a.y)
      ? p.x > a.x
        ? 'right'
        : 'left'
      : p.y > a.y
        ? 'front'
        : 'back';
}
export function log(s: Game, msg: string) {
  s.journal.unshift('Dia ' + day(s) + '   /   ' + msg);
  s.journal.length = Math.min(s.journal.length, 32);
  s.journalId++;
}
function feat(s: Game, title: string) {
  if (!s.feats.includes(title)) {
    s.feats.push(title);
    log(s, 'Feito • ' + title);
  }
}
function favor(s: Game, k: number) {
  s.favor[k] = Math.min(2, s.favor[k]! + 1);
}
function practice(s: Game, k: number) {
  if (s.earned[k]! >= 2) return;
  s.earned[k]!++;
  s.skill[k]!++;
  const n = s.skill[k]!;
  if (n === 5) {
    s.points++;
    log(s, skills[k] + ' avançou! Distribua 1 ponto no perfil.');
  }
  const learn =
    k === 3
      ? n === 1
        ? 5
        : n === 5
          ? 3
          : n === 15
            ? 2
            : -1
      : k === 2
        ? n === 5
          ? 1
          : n === 15
            ? 4
            : -1
        : -1;
  if (learn >= 0) {
    const skill = content.abilities[learn]!;
    if (!s.known.includes(skill.id)) {
      s.known.push(skill.id);
      if (s.equipped.length < 3) s.equipped.push(skill.id);
      log(s, 'Aprendeu ' + skill.name);
    }
  }
}
function deliver(s: Game, cargo: number) {
  s.delivered += cargo;
}
function available(s: Game) {
  return Math.max(
    0,
    Math.min(
      4 - s.quota,
      8 - s.stock - s.delivered - s.traders.reduce((n, t) => n + t.cargo, 0) - (s.trade ? 1 : 0),
    ),
  );
}
export const room = available;
function roadFor(s: Game, wheels: boolean, knows: boolean) {
  const options: { path: P[]; cost: number; reason: string; kind: string }[] = [];
  const add = (path: P[] | null, extra: number, reason: string, kind: string) => {
    if (path) options.push({ path, cost: path.length / 2 + extra, reason, kind });
  };
  if (s.bridge)
    add(
      trace({ bridge: true, boat: false, high: true }, shore, [mill]),
      12 * toll(s),
      toll(s) ? 'Ponte • 2 moedas de pedágio' : 'Ponte livre',
      'ponte',
    );
  if (boat(s))
    add(
      trace({ bridge: false, boat: true, high: true }, shore, [mill]),
      5,
      'Pela balsa, sem tarifa',
      'balsa',
    );
  if (knows && !wheels && !high(s) && s.route.length)
    add(s.route.slice(1), 0, 'Atalho • ' + (s.routeName || 'Passo das Pedras'), 'raso');
  return options.sort((a, b) => a.cost - b.cost)[0];
}
function runTrade(s: Game) {
  const dita = s.traders[0]!;
  for (const [i, t] of s.traders.entries()) {
    if (!i && (s.guide || s.choose)) continue;
    if (t.path.length) {
      step(t, 0.245);
      continue;
    }
    if (t.leg === 'home') {
      const p = s.people[0]!;
      p.x = t.x;
      p.y = t.y;
      p.old = pt(t.x, t.y);
      p.path = [];
      t.leg = '';
    } else if (t.leg === 'out') {
      t.leg = 'back';
      const route = roadFor(s, t.wheels, i ? s.knows : true);
      if (!route) {
        t.reason = 'Espera a água baixar';
        t.leg = 'out';
        continue;
      }
      t.kind = route.kind;
      t.reason = route.reason;
      t.path = [...route.path.slice(0, -1).reverse(), pt(36, 30)];
    } else if (t.leg === 'back') {
      if (t.kind === 'raso') {
        s.uses++;
        s.lastUse = day(s);
        if (!s.users.includes(t.name)) s.users.push(t.name);
        if (s.uses >= 3 && s.users.length >= 2 && !s.routeName) {
          s.routeName = 'Caminho de ' + s.name;
          s.roadNotice = true;
          feat(s, 'Uma estrada com seu nome');
        }
      }
      const qty = t.cargo;
      deliver(s, qty);
      t.cargo = 0;
      t.leg = '';
      t.next = s.tick + 140;
      t.wheels = !i;
      t.reason = 'Farinha entregue';
      log(s, t.name + ' trouxe ' + qty + ' de farinha. Estoque previsto de ' + stock(s) + '.');
      if (i) {
        t.leg = 'home';
        t.path = trace(water(s), t, [s.people[0]!.home]) ?? [];
        t.reason = 'De volta à praça';
      }
      if (!i && s.escort) {
        s.coins += 4;
        s.escort = false;
        practice(s, 2);
        favor(s, 0);
        log(s, 'Escolta concluída! +4 moedas');
        feat(s, 'Guardião da estrada');
      }
      if (high(s)) feat(s, 'Frete na cheia');
    } else if (t.leg === 'arrive') {
      if (i && s.public && !s.knows) {
        s.knows = true;
        log(s, 'Nilo leu a placa e aprendeu o caminho.');
      }
      if (i && (!available(s) || !s.knows || !roadFor(s, false, true))) {
        t.leg = 'home';
        t.path = trace(water(s), t, [s.people[0]!.home]) ?? [];
        t.reason = 'De volta à praça';
        continue;
      }
      if (i) Object.assign(s.people[0]!, actor(t.x, t.y));
      t.leg = '';
      t.next = s.tick + 8;
    } else if (s.tick >= t.next && s.tick % 10 === 0 && available(s) > 0) {
      if (i && (s.recruit[0] || (!s.knows && !s.public))) continue;
      if (i && dist(t, shore) > 1) {
        if (!roadFor(s, false, true)) {
          t.next = s.tick + 80;
          continue;
        }
        const p = s.people[0]!;
        t.x = p.x;
        t.y = p.y;
        t.old = pt(p.x, p.y);
        t.leg = 'arrive';
        t.reason = 'Indo à ponte';
        t.path = trace(water(s), t, [shore]) ?? [];
        continue;
      }
      if (i && s.public && !s.knows) {
        s.knows = true;
        log(s, 'Nilo leu a placa e aprendeu o caminho.');
      }
      const wheels = !i && !!(s.bridge || boat(s));
      const choice = roadFor(s, wheels, i ? s.knows : true);
      if (!choice) {
        t.reason = high(s) ? 'Água alta • aguardando' : i ? 'Sem rota conhecida' : 'A ponte caiu';
        continue;
      }
      t.wheels = wheels;
      t.path = choice.path;
      t.kind = choice.kind;
      t.reason = choice.reason;
      t.leg = 'out';
      t.cargo = Math.min(wheels ? 4 : 1, available(s));
      s.quota += t.cargo;
      log(s, t.name + ' saiu. ' + choice.reason);
    }
  }
  if (s.escort && s.tick % 4 === 0 && dita.leg && dist(s.hero, dita) > 1.7) {
    s.hero.path = trace(water(s), s.hero, [dita]) ?? [];
  }
}
function dawn(s: Game) {
  s.stock = stock(s);
  s.delivered = 0;
  s.quota = 0;
  s.visits = [];
  s.earned.fill(0);
  const d = day(s);
  if (d >= 2 && !s.bridge && !s.route.length && !boat(s) && !s.turns && !s.guide && !s.choose) {
    if (!s.order) {
      s.order = 'coroa';
      log(s, 'Dita vai contratar a Coroa amanhã, se a ponte continuar fechada.');
    }
  }
  if (
    s.guide ||
    s.route.length ||
    s.turns ||
    boat(s) ||
    s.work === 'livre' ||
    s.work === 'coroa' ||
    s.work === 'turno'
  )
    s.order = '';
  if (!s.stall && s.routeName && s.uses >= 3) {
    s.stall = true;
    log(s, 'Rosa abriu uma banca no Passo das Pedras.');
  }
  if (s.order && d >= 3 && !s.bridge) {
    s.bridge = 'Coroa';
    s.taxEnd = d + 4;
    s.order = '';
    log(s, 'Dita contratou a Coroa. A ponte abriu com pedágio.');
  }
  if (s.uses && d - s.lastUse >= 4) {
    s.uses = 0;
    log(s, 'O mato cobriu o atalho. O nome continua no livro.');
  }
  if (s.building.includes(1)) s.coins += 2;
  if (s.building.includes(4) && s.fish && (s.uses || s.bridge || boat(s))) {
    const v = Math.min(2, s.fish);
    s.fish -= v;
    s.coins += v * 3;
    log(s, 'A banca vendeu peixe por ' + v * 3 + ' moedas.');
  }
  const f = fair(s);
  log(
    s,
    (high(s) ? 'Cheia. O raso fechou.' : d % 4 === 3 ? 'Amanhã o rio sobe.' : 'Amanheceu em Brumavale.') +
      (f >= 0 ? ' Feira: ' + fairs[f] + '.' : '') +
      ' Farinha: ' +
      s.stock +
      '/8.',
  );
}
function finish(s: Game) {
  const job = s.work;
  s.work = '';
  s.workTicks = 0;
  if (job === 'lenha') {
    s.wood += 4;
    log(s, '+4 lenhas do bosque');
  }
  if (job === 'pedra') {
    s.stone += 3;
    log(s, '+3 pedras da pedreira');
  }
  if (job === 'peixe') {
    s.fish += 2;
    log(s, '+2 peixes frescos');
  }
  if (job === 'roca') {
    s.coins += 4;
    s.food++;
    log(s, 'Colheita • +4 moedas e 1 pão');
  }
  if (job === 'ervas') {
    practice(s, 3);
    favor(s, 1);
    s.meds++;
    s.tile = true;
    log(s, 'Iara lhe deu o azulejo de Ana e 1 bandagem.');
  }
  if (job === 'turno') {
    s.turns++;
    if (s.turns >= 2) {
      s.boatEnd = day(s) + 3;
      s.turns = 1;
      feat(s, 'O rio é de todos');
      log(s, 'Balsa aberta por três dias.');
    } else log(s, 'Falta um turno para a balsa.');
  }
  if (job === 'livre' || job === 'coroa') {
    s.bridge = job === 'livre' ? 'Comunidade' : 'Coroa';
    s.order = '';
    s.taxEnd = job === 'livre' ? 0 : day(s) + 4;
    feat(s, 'Ponte restaurada');
    log(s, 'A ponte reabriu. ' + (toll(s) ? 'Pedágio por quatro dias.' : 'Passagem gratuita.'));
  }
  if (job === 'build') {
    s.building.push(s.workArg);
    s.plots.push(s.workPlot);
    feat(s, 'Um lugar para chamar de seu');
    log(s, buildings[s.workArg]![0] + ' na Várzea do Sino!');
  }
  if (job !== 'ervas') practice(s, 1);
}
function work(s: Game, id: string, ticks: number) {
  s.work = id;
  s.workTicks = s.workMax = ticks;
  s.hero.path = [];
  s.arrive = '';
}
export type Command = { type: string; id?: string; n?: number; plot?: number; p?: P; points?: P[] };
export function command(s: Game, c: Command) {
  const a = s.hero,
    id = c.id ?? '',
    n = c.n ?? 0,
    dita = s.traders[0]!;
  const near = (key: string) => dist(a, loc(key)) <= 2.5;
  const no = (msg = 'Aproxime-se primeiro.') => log(s, msg);
  if (s.work) {
    if (c.type === 'go') log(s, 'Aguarde o fim do trabalho para viajar.');
    return;
  }
  if (s.choose) {
    if (c.type === 'share') {
      s.choose = false;
      s.public = c.n === 1;
      log(
        s,
        s.public ? 'Placa erguida! Nilo pode aprender a rota.' : 'Segredo guardado entre você e Dita.',
      );
    }
    return;
  }
  if (s.guide && c.type !== 'cancel') return no('Termine o percurso ou cancele a viagem.');
  switch (c.type) {
    case 'rename':
      if (s.routeName && id.trim()) {
        s.routeName = id.trim().slice(0, 26);
        log(s, 'A estrada ganhou o nome de ' + s.routeName + '.');
      }
      break;
    case 'stall':
      if (s.stall && near('raso') && s.visitStall !== day(s) && s.fish > 0) {
        s.fish--;
        s.visitStall = day(s);
        s.coins += 6;
        log(s, 'Rosa pagou 6 moedas pelo peixe do dia.');
      }
      break;
    case 'ring':
      if (near('refugio') && s.building.includes(6)) {
        for (let i = 0; i < 2; i++) if (s.recruit[i]) Object.assign(s.people[i]!, actor(18 + i * 2, 47));
        log(
          s,
          high(s)
            ? 'O rio vai baixar amanhã.'
            : 'Próxima cheia no dia ' + (day(s) + 4 - (day(s) % 4)) + '.',
        );
      }
      break;
    case 'jump': {
      if (combat(s) || s.trade || s.escort || a.path.length || s.target !== -1)
        return no('Pare em local seguro antes de dormir.');
      const until = day(s) * dayLength;
      while (s.tick < until && !combat(s)) tick(s);
      break;
    }
    case 'go': {
      if (!c.p) return;
      const path = trace(water(s), a, [c.p]);
      if (!path)
        return no(
          high(s) && !s.bridge && !boat(s)
            ? 'Cheia! Durma até amanhã ou abra uma travessia.'
            : 'Caminho bloqueado. Tente um ponto próximo.',
        );
      a.path = path;
      s.arrive = id;
      s.hold = false;
      s.target = -1;
      s.flight = 20;
      s.escort = false;
      break;
    }
    case 'cancel':
      if (s.trade) {
        s.trade = false;
        s.quota = Math.max(0, s.quota - 1);
      }
      if (s.guide) {
        s.route = [];
        s.guide = false;
        dita.path = trace(water(s), dita, [shore]) ?? [];
        dita.leg = 'arrive';
        dita.cargo = 0;
        s.quota = Math.max(0, s.quota - 1);
      }
      s.escort = false;
      a.path = [];
      s.target = -1;
      s.hold = false;
      s.arrive = '';
      log(s, 'Ordem cancelada.');
      break;
    case 'guide': {
      if (!near('ponte') || dita.leg || s.trade || s.escort || !available(s) || high(s) || s.route.length)
        return no('O caminho não está disponível agora.');
      if ((c.points?.length ?? 0) > 3) return no('Use até três pontos.');
      const path = shortcut(c.points);
      if (!path) return no('O traçado precisa cruzar o raso. Evite o rio e as árvores ao marcar.');
      const start = trace(water(s), a, [shore]);
      if (!start) return no();
      a.path = [...start, ...path.slice(1)];
      s.arrive = '';
      s.guide = true;
      dita.path = path.slice(1);
      dita.wheels = false;
      dita.cargo = 1;
      s.quota++;
      dita.reason = 'Seguindo ' + s.name;
      s.route = path;
      break;
    }
    case 'sign':
      if (s.route.length) {
        s.public = !s.public;
        log(
          s,
          s.public ? 'Placa instalada. A trilha é pública.' : 'Placa retirada. Quem já aprendeu se lembra.',
        );
      }
      break;
    case 'freight':
      if (!near('ponte') || s.trade || s.escort || !available(s))
        return no('Nenhum frete livre. Volte amanhã.');
      if (!s.bridge && !boat(s) && high(s)) return no('Espere a água baixar.');
      if (toll(s) > s.coins) return no('Faltam moedas.');
      s.trade = true;
      s.quota++;
      s.coins -= toll(s);
      log(s, 'Entregue o grão no moinho.');
      break;
    case 'unload':
      if (!near('moinho') || !s.trade) return no();
      s.trade = false;
      deliver(s, 1);
      s.coins += 3;
      favor(s, 0);
      practice(s, 0);
      feat(s, 'Freteiro do vale');
      log(s, 'Carga recebida! +3 moedas.');
      break;
    case 'escort':
      if (!['out', 'back'].includes(dita.leg) || s.trade || dist(a, dita) > 4)
        return no('Vá até Dita enquanto ela viaja.');
      s.escort = true;
      s.hold = false;
      s.arrive = '';
      a.path = [];
      log(s, 'Fique com Dita até a volta.');
      break;
    case 'policy':
      if (!['livre', 'coroa'].includes(id) || s.bridge || !near('ponte')) return no();
      if (id === 'livre') {
        if (s.planks < 6) return no('São necessárias 6 tábuas.');
        s.planks -= 6;
      }
      work(s, id, id === 'livre' ? 100 : 45);
      break;
    case 'turno':
      if (near('cais') && !s.building.includes(5)) work(s, 'turno', 70);
      break;
    case 'gather': {
      const sources: Record<string, string> = {
        lenha: 'bosque',
        peixe: 'lago',
        pedra: 'pedra',
        roca: 'roca',
        ervas: 'praca',
      };
      const k = sources[id];
      if (!k || !near(k)) return no();
      const cap = id === 'lenha' && s.building.includes(2) ? 6 : 3;
      if (s.visits.filter((x) => x === id).length >= cap) return no('Volte amanhã.');
      s.visits.push(id);
      work(s, id, 40);
      break;
    }
    case 'saw': {
      const fee = s.building.includes(3) ? 0 : 1;
      if (s.wood < 2 || s.coins < fee) return no('Precisa de 2 lenhas' + (fee ? ' e 1 moeda.' : '.'));
      s.wood -= 2;
      s.planks++;
      s.coins -= fee;
      practice(s, 1);
      log(s, '+1 tábua');
      break;
    }
    case 'build': {
      const b = buildings[n],
        plot = c.plot ?? 0;
      if (
        !b ||
        !near('refugio') ||
        s.building.includes(n) ||
        s.plots.includes(plot) ||
        plot < 0 ||
        plot > 6
      )
        return no();
      if (s.planks < b[2] || s.stone < b[3]) return no('Faltam materiais. Veja o mercado de Brumavale.');
      s.planks -= b[2];
      s.stone -= b[3];
      s.workArg = n;
      s.workPlot = plot;
      work(s, 'build', 60);
      break;
    }
    case 'armor':
      if (s.building.includes(3) && s.stone >= 3 && !s.armor) {
        s.armor = true;
        s.stone -= 3;
        log(s, 'Cota de malha equipada.');
      } else no('Faltam 3 pedras e a oficina.');
      break;
    case 'buy': {
      if (!near('vila')) return no();
      if (id === 'sell' && s.fish > 0) {
        s.fish--;
        s.coins += 3;
        log(s, 'Peixe vendido. +3 moedas');
        break;
      }
      const cost = ({ meds: 4, food: price(s.stock), planks: 2, stone: 3 } as Record<string, number>)[id];
      if (!cost || s.coins < cost) return no('Sem estoque ou moedas.');
      if (id === 'food') {
        s.stock--;
        s.food++;
      } else if (id === 'planks') s.planks++;
      else if (id === 'meds') s.meds++;
      else if (id === 'stone') s.stone++;
      s.coins -= cost;
      log(s, 'Compra concluída. −' + cost + ' moedas.');
      break;
    }
    case 'eat':
      if (combat(s)) return no('Aguarde o fim do combate.');
      if (s.hp >= attrs(s).maxHp) return no('Sua vida já está cheia.');
      if (id === 'meds' && s.meds > 0) s.meds--;
      else if (id === 'food' && s.food > 0) s.food--;
      else if (id === 'fish' && s.fish > 0) s.fish--;
      else return no('Sem provisões.');
      s.hp = Math.min(attrs(s).maxHp, s.hp + (id === 'meds' ? 30 : 15));
      log(s, 'Você recuperou vida.');
      break;
    case 'spirit':
      if (!near('ruinas') || s.fragment || !s.tile || high(s))
        return no('Traga o azulejo de Iara na baixa.');
      s.enemies[3]!.hp = 0;
      s.enemies[3]!.chase = false;
      s.fragment = true;
      s.tile = false;
      practice(s, 3);
      feat(s, 'A voz de Ana');
      log(s, 'O sino se cala. +1 fragmento arcano.');
      break;
    case 'chest':
      if (s.box || s.enemies.slice(0, 3).some((e) => e.hp > 0) || dist(a, pt(68, 18)) > 3)
        return no('O baú ainda está guardado.');
      s.box = true;
      s.coins += 20;
      s.meds++;
      feat(s, 'Tesouro recuperado');
      log(s, '+20 moedas e 1 bandagem');
      break;
    case 'ally':
      if (s.favor[n] !== 2 || !near('praca') || (!n && s.traders[1]!.leg))
        return no('Volte à praça quando o aliado estiver livre.');
      s.recruit[n] = !s.recruit[n];
      log(s, villagers[n] + (s.recruit[n] ? ' entrou no grupo.' : ' voltou à vila.'));
      break;
    case 'festival': {
      const f = fair(s);
      if (!near('praca') || f < 0 || s.fairDay === day(s)) return no();
      if (![s.building.includes(1), s.fragment, s.stone >= 2, s.fish >= 2][f])
        return no('O pedido da comitiva ainda está pendente.');
      if (f === 2) s.stone -= 2;
      if (f === 3) s.fish -= 2;
      s.fairDay = day(s);
      s.coins += 8;
      if (!s.fairRewards.includes(f)) s.fairRewards.push(f);
      feat(s, 'Amizade • ' + fairs[f]);
      log(s, 'Feira concluída! +8 moedas.');
      break;
    }
    case 'point':
      if (s.points && Object.hasOwn(s.stats, id) && s.stats[id as keyof Attributes] < 20) {
        s.stats[id as keyof Attributes]++;
        s.points--;
        log(s, 'Atributo aprimorado.');
      }
      break;
    case 'equip':
      if (!s.known.includes(id) || combat(s)) break;
      if (s.equipped.includes(id)) s.equipped = s.equipped.filter((i) => i !== id);
      else if (s.equipped.length < 3) s.equipped.push(id);
      else no('Retire uma das três técnicas primeiro.');
      break;
    case 'stance':
      if (posture[n]) s.stance = n;
      break;
    case 'hold':
      s.hold = !s.hold;
      s.hero.path = [];
      s.arrive = '';
      s.target = -1;
      break;
    case 'attack':
      if (s.enemies[n]?.hp) {
        s.escort = false;
        s.target = n;
        a.path = [];
        s.hold = false;
        s.flight = 0;
        s.arrive = '';
      }
      break;
    case 'retreat':
      s.escort = false;
      s.target = -1;
      s.flight = 65;
      s.hold = false;
      s.arrive = '';
      a.path = trace(water(s), a, [a.x > 40 ? mill : shore]) ?? [];
      break;
  }
}

function fight(s: Game) {
  const a = s.hero,
    rng = new Rng(s.rng),
    stats = attrs(s),
    role = s.role;
  const weapon = content.items.find((i) => i.id === jobs[role]!.weaponId)!;
  if (weapon.slot !== 'arma') return;
  const has = (k: number) => s.equipped.includes(content.abilities[k]!.id);
  const ready = (k: number, cost: number) =>
    has(k) && !s.spell[k] && s.mp >= cost + (k !== 5 && k !== 1 && has(5) ? 18 : 0);
  function cast(k: number, mp: number, seconds: number) {
    s.spell[k] = seconds * 10;
    s.mp -= mp;
    s.cool = 10;
    a.swing = 8;
  }
  s.mp = Math.min(stats.maxMana, s.mp + stats.manaRegen / 10);
  if (s.hp > 0 && !combat(s)) s.hp = Math.min(stats.maxHp, s.hp + 0.1);
  s.cool = Math.max(0, s.cool - 1);
  s.guard = Math.max(0, s.guard - 1);
  s.flight = Math.max(0, s.flight - 1);
  for (let j = 0; j < 6; j++) if (s.spell[j]) s.spell[j]!--;
  let nearest = -1,
    dmin = Infinity;
  for (const [i, e] of s.enemies.entries()) {
    if (e.hp <= 0) continue;
    const d = dist(e, a),
      magic = i === 3;
    const range = magic ? 5 : i === 2 ? 6 : 1.25;
    e.chase = dist(e.home, a) <= [12, 12, 10, 9][i]! && (e.chase || d <= [7, 7, 8, 6][i]! || e.hit > 0);
    if (!e.chase) {
      if (dist(e, e.home) > 0.3 && s.tick % 10 === 0) e.path = trace(water(s), e, [e.home]) ?? [];
      if (s.tick - s.lastHit >= 100) e.hp = Math.min(e.max, e.hp + 0.1);
    } else {
      if (d < dmin) {
        nearest = i;
        dmin = d;
      }
      if (!e.stun && s.tick % 4 === 0) e.path = d > range ? (trace(water(s), e, [a]) ?? []) : [];
      if (!e.stun && d <= range && s.flight < 55) {
        face(e, a);
        if (e.cool <= 0) {
          e.swing = 8;
          e.cool = magic ? 25 : i === 2 ? 17 : 15;
          if (magic || rng.chance(85 - stats.dodge)) {
            s.hp = Math.max(
              0,
              s.hp - (magic ? 24 : ((i === 2 ? 18 : 22) * 60) / (60 + stats.armor + (s.guard ? 18 : 0))),
            );
            a.hit = 5;
            s.lastHit = s.tick;
          }
        } else e.cool--;
      }
    }
    if (e.burn > 0) {
      e.burn--;
      if (e.burn % 10 === 0) e.hp -= 3;
    }
    if (e.stun > 0) e.stun--;
    else step(e, e.slow > 0 ? 0.14 : 0.2);
    if (e.slow > 0) e.slow--;
  }
  if (s.hp <= 0) {
    const pos = s.building.includes(0) ? loc('refugio') : loc('vila');
    s.hero = actor(pos.x, pos.y);
    s.hp = stats.maxHp * 0.5;
    s.mp = stats.maxMana * 0.3;
    s.target = -1;
    s.escort = false;
    s.arrive = '';
    s.hold = false;
    if (s.trade) s.quota = Math.max(0, s.quota - 1);
    s.trade = false;
    const lost = Math.floor(s.coins * 0.1);
    s.coins -= lost;
    for (const e of s.enemies) e.chase = false;
    log(s, 'Resgate em ' + pos.name + '. Você perdeu ' + lost + ' moedas.');
    s.rng = rng.getState();
    return;
  }
  if (
    nearest >= 0 &&
    !s.flight &&
    s.target === -1 &&
    !s.hold &&
    (s.stance === 2 || s.hp <= stats.maxHp * (s.stance === 0 ? 0.25 : 0.15))
  ) {
    command(s, { type: 'retreat' });
    log(s, 'O grupo está recuando.');
  }
  const idx = s.target >= 0 ? s.target : nearest,
    enemy = s.enemies[idx];
  if (enemy && enemy.hp > 0 && !s.flight && (s.target >= 0 || s.stance !== 2)) {
    const d = dist(a, enemy),
      range = Math.max(weapon.range, ready(2, 14) || ready(3, 12) ? 6 : 0);
    if (
      d > range &&
      !s.hold &&
      !s.guide &&
      !s.work &&
      s.tick % 4 === 0 &&
      (s.target >= 0 || (!a.path.length && s.stance === 1))
    ) {
      a.path = trace(water(s), a, [enemy]) ?? [];
    } else if (d <= range && s.target >= 0) a.path = [];
    if (!s.cool && d <= range) {
      face(a, enemy);
      let dmg = 0,
        phys = false;
      if (s.hp <= stats.maxHp * 0.55 && ready(5, 18)) {
        cast(5, 18, 10);
        s.hp = Math.min(stats.maxHp, s.hp + 18 + 2 * s.stats.men);
      } else if (s.hp < stats.maxHp * 0.65 && ready(1, 10)) {
        cast(1, 10, 16);
        s.guard = 60;
      } else if (ready(4, 10) && weapon.range < 3 && d <= weapon.range) {
        cast(4, 10, 10);
        dmg = physicalDamage(s.stats, weapon.damage) * 0.8;
        enemy.stun = 12;
        phys = true;
      } else if (ready(3, 12) && !enemy.slow) {
        cast(3, 12, 6);
        dmg = 12 + 2 * s.stats.men;
        enemy.slow = 30;
      } else if (ready(2, 14)) {
        cast(2, 14, 5);
        dmg = 16 + 2 * s.stats.men;
        enemy.burn = 40;
      } else if (d <= weapon.range) {
        phys = true;
        dmg = physicalDamage(s.stats, weapon.damage);
        if (ready(0, 8)) {
          cast(0, 8, 5);
          dmg *= 1.6;
        }
        s.cool = Math.ceil(attackInterval(s.stats, weapon.interval) * 10);
        a.swing = 9;
      }
      if (phys)
        dmg = rng.chance(Math.max(60, Math.min(98, stats.accuracy - [12.5, 12.5, 15.5, 11][idx]!)))
          ? (dmg * 60) / (60 + [8.5, 8.5, 4, 3][idx]!)
          : 0;
      if (dmg > 0) {
        enemy.hp -= dmg;
        enemy.hit = 5;
        s.lastHit = s.tick;
      }
    }
    if (d < 6 && s.tick % 19 === 0 && s.recruit[0]) {
      enemy.hp -= 12;
      s.people[0]!.swing = 8;
    }
    if (s.recruit[1] && s.tick % 42 === 0) {
      s.hp = Math.min(stats.maxHp, s.hp + 14);
      s.people[1]!.swing = 8;
    }
  }
  for (const [i, e] of s.enemies.entries()) {
    if (e.hp > 0 || e.max === 0) continue;
    e.hp = 0;
    e.max = 0;
    e.path = [];
    e.chase = false;
    if (s.target === i) {
      s.target = -1;
      a.path = [];
    }
    if (i === 3 && !s.fragment) {
      s.fragment = true;
      feat(s, 'O sino submerso');
      log(s, 'Espírito libertado. +1 fragmento arcano.');
    }
    if (i !== 3) {
      const reward = i === 2 ? 8 : 6;
      s.coins += reward;
      practice(s, 2);
      log(s, enemyNames[i] + ' derrotado. +' + reward + ' moedas.');
    }
  }
  s.rng = rng.getState();
}
export function tick(s: Game) {
  if (s.choose) return;
  s.tick++;
  if (s.tick % dayLength === 0) dawn(s);
  if (s.work && --s.workTicks <= 0) finish(s);
  const speed = attrs(s).moveSpeed * 0.115;
  step(s.hero, speed);
  if (s.guide) {
    const d = s.traders[0]!;
    // O guia abre um espaço de dois passos antes de Dita começar a segui-lo.
    if (d.path.length >= s.hero.path.length + 2 || !s.hero.path.length) step(d, speed);
    if (!s.hero.path.length && !d.path.length) {
      s.guide = false;
      s.choose = true;
      d.leg = 'out';
      s.coins += 5;
      practice(s, 0);
      favor(s, 0);
      feat(s, 'Guia do Passo das Pedras');
      log(s, 'Dita aprendeu o caminho! +5 moedas.');
    }
  }
  runTrade(s);
  for (const [i, p] of s.people.entries()) {
    if (i === 0 && s.traders[1]!.leg) continue;
    if (s.recruit[i]) {
      if (s.tick % 5 === 0 && dist(s.hero, p) > 1.5 + i * 0.6) p.path = trace(water(s), p, [s.hero]) ?? [];
      if (dist(p, s.hero) < 1.2) p.path = [];
    } else if (i === 4 && s.stall) {
      if (s.tick % 40 === 1 && dist(p, pt(35, 48)) > 1) p.path = trace(water(s), p, [pt(35, 48)]) ?? [];
    } else if ((s.tick + 31 * i) % 117 === 1) {
      const target = pt(p.home.x + ((s.tick + i) % 5) - 2, p.home.y + ((s.tick + 2 * i) % 3) - 1);
      p.path = trace(water(s), p, [target]) ?? [];
    }
    step(p, s.recruit[i] ? 0.31 : 0.085);
  }
  fight(s);
}
export function encode(s: Game) {
  return JSON.stringify(s);
}
export function decode(value: string | null): Game | null {
  if (!value) return null;
  try {
    const s: Game = JSON.parse(value);
    if (
      s.format !== 4 ||
      !content.appearance.races.some((r) => r.id === s.appearance.raceId) ||
      !Array.isArray(s.known) ||
      !s.known.every((id) => content.abilities.some((a) => a.id === id)) ||
      typeof s.routeName !== 'string' ||
      s.plots.some((n) => n < 0 || n >= 7) ||
      s.building.some((n) => !buildings[n]) ||
      !jobs[s.role] ||
      typeof s.name !== 'string' ||
      s.name.length > 20 ||
      !Number.isInteger(s.tick) ||
      !Array.isArray(s.hero.path) ||
      s.people.length !== 7 ||
      s.traders.length !== 2 ||
      s.enemies.length !== 4 ||
      !Number.isFinite(s.hp) ||
      !s.appearance.raceId ||
      !Array.isArray(s.building)
    )
      return null;
    const copy = structuredClone(s);
    tick(copy);
    return s;
  } catch {
    return null;
  }
}
