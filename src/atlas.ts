import '@fontsource-variable/cinzel';
import '@fontsource-variable/nunito-sans';
import './ui/atlas/style.css';
import { icon as I } from './ui/atlas/icons';
import { GameClock, type GameSpeed } from './core/clock';
import { DEFAULT_APPEARANCE, type Appearance } from './core/world';
import {
  type Game,
  type Command,
  newGame,
  content,
  jobs,
  attrs,
  day,
  dayLength,
  price,
  stock,
  high,
  boat,
  toll,
  room,
  buildings,
  skills,
  posture,
  villagers,
  fair,
  fairs,
  enemyNames,
  combat,
  encode,
  decode,
  tick,
  command,
} from './core/atlas/valley';
import { loc, places, pt, dist, plots, shortcut, type P } from './core/atlas/map';
import { Scene, look, portrait, mapPaint } from './render/atlas/scene';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T;
const home = $('home'),
  play = $('play'),
  hud = $('hud'),
  veil = $('veil'),
  toast = $('toast');
const clock = new GameClock();
const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const key = 'm3.atlas.vale.v4';
let saveOK = true;
function get(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function read() {
  return decode(get(key)) ?? decode(get(key + '.old'));
}
let s: Game,
  scene: Scene,
  mode = 'home',
  panel = '',
  speed: GameSpeed = 1,
  queue: Command[] = [],
  waitFor = '',
  track = -1;
let sound = get('m3.som') !== 'off',
  audio: AudioContext | undefined,
  notice = 0,
  lastHUD = '',
  lastMusic = 0;
let guidePoints: P[] = [],
  plot = 0,
  editRole = 0,
  name = 'Lia',
  lookEdit: Appearance = {
    ...DEFAULT_APPEARANCE,
    skinColorId: 'cor.pele_morena',
    hairId: 'cabelo.coque',
    hairColorId: 'cor.cabelo_preto',
    clothColorId: 'cor.tecido_turquesa',
  };
function save() {
  if (!s) return;
  try {
    const old = get(key);
    if (old && decode(old)) localStorage.setItem(key + '.old', old);
    localStorage.setItem(key, encode(s));
    saveOK = true;
  } catch {
    saveOK = false;
    hint('Sem armazenamento. Não feche esta aba.');
  }
}
function tone(hz = 430, length = 0.16, gain = 0.05, delay = 0) {
  if (!sound || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    const a = audio,
      o = a.createOscillator(),
      g = a.createGain(),
      t = a.currentTime + delay;
    o.type = 'sine';
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + length + 0.05);
  } catch {}
}
function bell() {
  tone(523, 1, 0.07);
  tone(784, 1.4, 0.045, 0.1);
  tone(1046, 1, 0.018, 0.26);
}
function hint(msg: string) {
  toast.textContent = msg;
  toast.hidden = false;
  window.clearTimeout(notice);
  notice = window.setTimeout(() => (toast.hidden = true), 3300);
}
const btn = (id: string, icon: string, label: string, cl = '', disabled = false) =>
  `<button data-do="${id}" class="${cl}" ${disabled ? 'disabled' : ''}>${I(icon)}<span>${label}</span></button>`;
const round = (id: string, icon: string, label: string, cl = '') =>
  `<button data-do="${id}" class="round ${cl}" aria-label="${label}" title="${label}">${I(icon, 22)}</button>`;
const option = (id: string, icon: string, title: string, sub = '', cl = '', disabled = false) =>
  `<button class="opt ${cl}" data-do="${id}" ${disabled ? 'disabled' : ''}>${I(icon, 23)}<span><b>${title}</b>${sub ? '<small>' + sub + '</small>' : ''}</span>${I('right', 17)}</button>`;
const note = (txt: string) => '<p class="note">' + txt + '</p>';
const group = (title: string) => '<h3>' + title + '</h3>';
const row = (a: string, b: string) => '<div class="row">' + a + b + '</div>';
function welcome() {
  mode = 'home';
  panel = '';
  play.hidden = true;
  home.hidden = false;
  veil.hidden = true;
  toast.hidden = true;
  const prev = read();
  home.innerHTML = `<div class="shade"></div><div class="motes">${Array.from({ length: 27 }, (_, i) => `<i style="left:${(i * 67) % 99}%;bottom:${(i * 13) % 75}%;animation-delay:-${i * 0.7}s;animation-duration:${4 + (i % 7)}s"></i>`).join('')}</div>
 <div class="corner">${round('sound', sound ? 'sound' : 'mute', sound ? 'Desligar som' : 'Ligar som')}${round('help', 'help', 'Como jogar')}</div>
 <main class="welcome"><div class="brand"><div class="regal"><i></i>${I('crown', 51)}<i></i></div>
 <h1>Terras<span><i></i>sem<i></i></span>Coroa</h1>
 <div class="caption">O caminho do Ipê</div></div>
 <div class="start">
 ${prev ? btn('resume', 'play', 'Continuar', 'gold big') + '<p>' + esc(prev.name) + ' &nbsp; / &nbsp; Dia ' + day(prev) + '</p>' : ''}
 ${btn('new', 'compass', 'Nova jornada', prev ? 'flat' : 'gold big')}</div></main>
 <footer><span>M3 GAMES</span><span>EDIÇÃO ATLAS &nbsp; ◇ &nbsp; 0.3</span></footer>`;
}
const A = content.appearance;
function creator() {
  mode = 'creator';
  home.hidden = false;
  play.hidden = true;
  veil.hidden = true;
  panel = '';
  const race = A.races.find((i) => i.id === lookEdit.raceId)!;
  const hair = A.hair.find((h) => h.id === lookEdit.hairId);
  const hat = A.headgear.find((h) => h.id === lookEdit.headgearId);
  const colors = (k: string, ids: string[], value: string | null) =>
    `<div class="colors">${ids
      .map((id) => {
        const a = A.colors.find((x) => x.id === id)!;
        return `<button data-do="color:${k}:${id}" style="--c:${a.hex}" aria-label="${a.name}" class="${id === value ? 'on' : ''}"></button>`;
      })
      .join('')}</div>`;
  const cycle = (k: string, label: string, val: string) =>
    `<div class="cycle"><small>${label}</small><div>${round('prev:' + k, 'left', 'Anterior')}<b>${val}</b>${round('next:' + k, 'right', 'Próximo')}</div></div>`;
  const j = jobs[editRole]!,
    a = j.attributes!;
  const hue = (gr: string) => A.colors.filter((c) => c.group === gr).map((c) => c.id);
  home.innerHTML = `<main class="creation">
 <header>${round('home', 'back', 'Voltar')}<h2>Crie sua história</h2>${round('random', 'dice', 'Sortear aparência')}</header>
 <section class="scroll">
 <div class="char">
 <div class="preview"><canvas width="350" height="340" id="preview"></canvas>${cycle('race', 'Povo', race.name)}</div>
 <div class="details">
 <label for="name">Seu nome</label><input id="name" value="${esc(name)}" maxlength="18" autocomplete="off">
 <small>Pele</small>${colors('skinColorId', race.skins, lookEdit.skinColorId)}
 <small>Tecido</small>${colors('clothColorId', hue('tecido'), lookEdit.clothColorId)}
 </div></div>
 <div class="classlist">${jobs.map((c, i) => btn('role:' + i, ['shield', 'archer', 'star'][i]!, c.name, i === editRole ? 'active' : '')).join('')}</div>
 <div class="stats"><b>${j.summary}</b><span>${I('heart', 15)} ${60 + 8 * a.vig} PV &nbsp; ${I('star', 15)} ${20 + 8 * a.men} PM</span></div>
 <details id="more"><summary>Detalhes da aparência</summary>
 <div class="pair">${cycle('hair', 'Cabelo', hair?.name ?? 'Sem cabelo')}${cycle('hat', 'Acessório', hat?.name ?? 'Nenhum')}${cycle('eyes', 'Olhos', A.eyes.find((e) => e.id === lookEdit.eyesId)!.name)}</div>
 <small>Cor do cabelo</small>${colors('hairColorId', hue('cabelo'), lookEdit.hairColorId)}
 <small>Cor do acessório</small>${colors('headgearColorId', hue('tecido'), lookEdit.headgearColorId)}</details></section>
 ${btn('enter', 'arrow', 'Entrar no vale', 'gold big')}</main>`;
  portrait($('preview'), look('Lia', lookEdit, editRole), 5.6);
  $<HTMLInputElement>('name').oninput = (e) => (name = (e.target as HTMLInputElement).value);
}
function customize(cmd: string, k: string, id: string) {
  const expand = $<HTMLDetailsElement>('more').open,
    scroll = home.querySelector('.scroll')!.scrollTop;
  const next = (list: (string | null)[], v: string | null) =>
    list[(list.indexOf(v) + (cmd === 'prev' ? -1 : 1) + list.length) % list.length]!;
  if (cmd === 'color') Object.assign(lookEdit, { [k]: id });
  if (cmd === 'role') editRole = +k;
  if (cmd === 'random') {
    const pick = <T>(arr: T[]) => arr[crypto.getRandomValues(new Uint32Array(1))[0]! % arr.length]!;
    const r = pick(A.races);
    Object.assign(lookEdit, {
      raceId: r.id,
      skinColorId: pick(r.skins),
      hairId: pick(A.hair).id,
      eyesId: pick(A.eyes).id,
      headgearId: pick([null, null, ...A.headgear.map((h) => h.id)]),
      clothColorId: pick(A.colors.filter((c) => c.group === 'tecido')).id,
      hairColorId: pick(A.colors.filter((c) => c.group === 'cabelo')).id,
    });
  }
  if (k === 'race') {
    const r = next(
      A.races.map((r) => r.id),
      lookEdit.raceId,
    );
    lookEdit.raceId = r;
    lookEdit.skinColorId = A.races.find((x) => x.id === r)!.skins[1]!;
  }
  if (k === 'hair') lookEdit.hairId = next([null, ...A.hair.map((h) => h.id)], lookEdit.hairId);
  if (k === 'eyes')
    lookEdit.eyesId = next(
      A.eyes.map((h) => h.id),
      lookEdit.eyesId,
    );
  if (k === 'hat') lookEdit.headgearId = next([null, ...A.headgear.map((h) => h.id)], lookEdit.headgearId);
  creator();
  $<HTMLDetailsElement>('more').open = expand;
  home.querySelector('.scroll')!.scrollTop = scroll;
}
function start(game: Game) {
  s = game;
  mode = 'play';
  home.hidden = true;
  play.hidden = false;
  panel = '';
  veil.hidden = true;
  lastHUD = '';
  toast.hidden = true;
  scene ??= new Scene($('world'), touch);
  scene.cam = pt(s.hero.x + 1, s.hero.y - 0.45);
  scene.follow = true;
  queue = [];
  speed = 1;
  track = -1;
  plot = 0;
  waitFor = '';
  scene.scale = Math.min(56, Math.max(30, Math.min(innerWidth / 11, innerHeight / 15)));
  clock.setSpeed(1);
  bell();
  save();
  renderHUD();
  if (s.choose) show('share');
}
function send(cmd: Command, after = '') {
  queue.push(cmd);
  waitFor = after;
  if (speed === 0) hint('Ordem preparada. Toque em ▶ para continuar.');
  close();
}
function go(id: string, p?: P) {
  const goal = p ?? loc(id);
  track = -1;
  scene.follow = true;
  send({ type: 'go', p: pt(goal.x, goal.y), id });
}
function touch(p: P, id: string) {
  if (mode !== 'play' || panel) return;
  if (id === 'journal') return show(id);
  if (id.startsWith('enemy')) {
    send({ type: 'attack', n: +id.slice(5) });
    scene.follow = true;
    return;
  }
  if (id.startsWith('trader')) {
    const i = +id.slice(-1),
      d = s.traders[i]!;
    if (i === 0 && !d.leg && !s.guide && dist(s.hero, d) <= 2.5) show('ponte');
    else if (!d.leg && !s.guide) go('ponte');
    else show(id);
    return;
  }
  if (id === 'chest') return go('chest', pt(68, 18));
  if (id) {
    if (dist(s.hero, loc(id)) <= 2.5) show(id);
    else go(id);
    return;
  }
  if (s.guide) return hint('Acompanhe Dita até o moinho ou cancele no menu de ordens.');
  go('', p);
}
const nearPlace = () =>
  places.filter((p) => dist(s.hero, p) <= 2.5).sort((a, b) => dist(s.hero, a) - dist(s.hero, b))[0];
const nearest = () => s.enemies.findIndex((e) => e.hp > 0 && e.chase);
function task() {
  const t = s.traders[0]!,
    p = nearPlace(),
    en = nearest();
  if (s.work) return ['', 'wait', 'Trabalhando…', Math.ceil(s.workTicks / 10) + ' s'];
  if (s.guide)
    return [
      'orders',
      'walk',
      'Guiando Dita',
      'Até o moinho • ' +
        Math.min(100, Math.round(100 * (1 - s.traders[0]!.path.length / s.route.length))) +
        '%',
    ];
  if (en >= 0) return ['orders', 'swords', enemyNames[en]!, 'Em combate  /  ' + posture[s.stance]];
  if (s.escort) return ['orders', 'shield', 'Escoltando Dita', 'Proteja o frete'];
  if (s.hero.path.length && s.arrive)
    return ['cancel', 'walk', 'A caminho de ' + (loc(s.arrive)?.name ?? 'um destino'), 'Toque para parar'];
  if (p)
    return [
      'site:' + p.id.slice(5),
      p.icon,
      p.name,
      p.id === 'vale.ponte' && !t.leg ? 'Falar com Dita' : p.desc,
    ];
  if (s.trade) return ['go:moinho', 'wheat', 'Levar grão ao moinho', 'Frete em andamento'];
  if (s.order) return ['go:ponte', 'crown', 'Proposta da Coroa', 'Dita vai decidir amanhã'];
  if (!s.route.length && !s.bridge && !boat(s))
    return ['go:ponte', 'route', 'A ponte partida', 'Encontrar Dita'];
  if (!s.routeName && s.route.length)
    return [
      'journal',
      'route',
      s.public ? 'A trilha de Dita' : 'Um segredo nosso',
      s.uses >= 3 ? 'Falta um segundo viajante' : s.uses + ' de 3 entregas',
    ];
  return ['map', 'map', 'Vale dos Exilados', 'Escolher destino'];
}
function renderHUD() {
  const st = attrs(s),
    [a, icon, title, sub] = task(),
    phase = (s.tick % dayLength) / dayLength;
  const info = [
    Math.floor(s.tick / 200),
    s.journalId,
    s.coins,
    s.armor,
    title,
    s.hp | 0,
    s.mp | 0,
    speed,
    a,
    sub,
    s.stance,
    scene.follow,
    s.hero.path.length > 0,
  ].join();
  if (lastHUD === info) return;
  lastHUD = info;
  const time = (6 + Math.floor(phase * 24)) % 24;
  hud.innerHTML = `<div class="top"><button class="vitals" data-do="profile"><canvas id="portrait" width="144" height="144"></canvas><div><b>${esc(s.name)}</b><span class="hp"><i style="width:${(s.hp / st.maxHp) * 100}%"></i></span><span class="mp"><i style="width:${(s.mp / st.maxMana) * 100}%"></i></span></div></button>
 <div class="economy">${I('coins', 18)} ${s.coins}</div>${round('menu', 'menu', 'Menu')}</div>
 <div class="time"><button data-do="time">${I(phase > 0.63 ? 'moon' : 'sun', 17)}Dia ${day(s)} <small>${String(time).padStart(2, '0')}h</small></button>${round('pause', speed ? 'pause' : 'play', 'Pausar ou retomar')}<button class="rate" data-do="speed">${speed || 1}×</button></div>
 <button class="river" data-do="time">${I('waves', 16)} ${high(s) ? 'Cheia' : day(s) % 4 === 3 ? 'Cheia amanhã' : 'Rio baixo'}</button>
 <div class="tools">${round('zoomIn', 'plus', 'Aproximar')}${round('zoomOut', 'minus', 'Afastar')}${round('center', 'center', 'Seguir personagem', scene.follow ? '' : 'lit')}</div>
 ${speed === 0 ? btn('pause', 'play', 'Pausado', 'pause') : ''}
 <div class="dock">${option(a!, icon!, title!, sub!, 'prompt', !a)}
 <nav>${[
   ['map', 'map', 'Mapa'],
   ['journal', 'book', 'Diário'],
   ['bag', 'bag', 'Bolsa'],
   ['build', 'hammer', 'Construir'],
   ['orders', 'swords', 'Ordens'],
 ]
   .map(([id, ic, txt]) => btn(id!, ic!, txt!))
   .join('')}</nav></div>`;
  portrait($('portrait'), look(s.name, s.appearance, s.role, s.armor), 2.65);
}

function close() {
  veil.hidden = true;
  panel = '';
  clock.setSpeed(speed);
  lastHUD = '';
}
function sheet(title: string, subtitle: string, body: string, fixed = false) {
  veil.hidden = false;
  veil.innerHTML = `<article><header><div><small>${subtitle}</small><h2>${title}</h2></div>${fixed ? '' : round('close', 'x', 'Fechar')}</header><section class="scroll">${body}</section></article>`;
}
function show(id: string) {
  if (!id) return;
  if (mode === 'play' && s.choose) id = 'share';
  panel = id;
  clock.setSpeed(0);
  toast.hidden = true;
  const op = option,
    txt = note,
    act = (cmd: string, ic: string, t: string, desc = '', off = false) =>
      op('act:' + cmd, ic, t, desc, '', off);
  if (id === 'help')
    return sheet(
      'Como jogar',
      'Guia do viajante',
      txt(
        'Toque no chão para caminhar. Arraste a paisagem para explorar e use dois dedos para mudar o zoom. A mira volta ao seu viajante.',
      ) +
        txt(
          'A ponte caiu. Fale com Dita e ensine uma rota, negocie o conserto ou siga a sua história. No Mapa, toque num lugar para ir até ele.',
        ) +
        txt(
          'O mundo para enquanto você lê. Com o relógio pausado, dê uma ordem e toque em ▶ para começar. A partida fica salva neste navegador.',
        ) +
        btn('close', 'check', 'Entendi', 'gold'),
    );
  if (id === 'confirm')
    return sheet(
      'Outra vida?',
      'Nova jornada',
      txt(
        'Ao entrar no vale, a nova jornada vai substituir a partida de ' +
          esc(read()!.name) +
          ' neste navegador.',
      ) +
        btn('create', 'arrow', 'Criar personagem', 'gold') +
        btn('close', 'back', 'Voltar', 'flat'),
    );
  const t = s.traders[0]!,
    d = day(s);
  const site = (body: string) => sheet(loc(id)?.name ?? 'Tesouro', loc(id)?.desc ?? 'Acampamento', body);
  const goTo = (id: string, txt?: string) =>
    op('go:' + id, loc(id).icon, txt ?? 'Ir até ' + loc(id).name, loc(id).desc);
  switch (id) {
    case 'menu':
      return sheet(
        'Jornada',
        'Terras Sem Coroa  /  Atlas',
        op(
          'save',
          'save',
          'Salvar agora',
          saveOK ? 'Cópia automática neste navegador' : 'Armazenamento indisponível',
        ) +
          op('sound', sound ? 'sound' : 'mute', sound ? 'Desligar o som' : 'Ligar o som') +
          op('help', 'help', 'Como jogar') +
          op('title', 'exit', 'Salvar e voltar ao início') +
          op('close', 'play', 'Continuar'),
      );
    case 'time':
      return sheet(
        'Dia ' + d,
        'Calendário do vale',
        txt(
          high(s)
            ? 'O raso está coberto. Amanhã o rio baixa.'
            : 'O rio sobe no dia ' + (d + 4 - (d % 4)) + '. A cheia dura um dia.',
        ) +
          txt(
            'A vila consome dois sacos ao amanhecer. A feira chega nos dias 6 e 7 de cada semana de oito dias.',
          ) +
          txt('Estoque atual <b>' + s.stock + '/8</b> • Amanhã <b>' + stock(s) + '/8</b>') +
          act(
            'jump',
            'moon',
            'Dormir até amanhã',
            'O tempo passa para todos. Pare em segurança e conclua os fretes primeiro.',
            combat(s) || s.trade || s.escort || s.guide || !!s.hero.path.length,
          ),
      );
    case 'map': {
      sheet(
        'Vale dos Exilados',
        'Toque no mapa para viajar',
        `<canvas id="chart" width="880" height="660"></canvas>` +
          txt('O ponto azul é você. Toque numa parada para caminhar até ela.') +
          '<div class="places">' +
          places.map((p) => btn('go:' + p.id.slice(5), p.icon, p.name)).join('') +
          '</div>',
      );
      const map = $<HTMLCanvasElement>('chart');
      mapPaint(map, s, scene.land);
      map.onclick = (e) => {
        const rect = map.getBoundingClientRect(),
          p = pt((e.offsetX * 80) / rect.width, (e.offsetY * 60) / rect.height);
        const nearest = places.slice().sort((a, b) => dist(p, a) - dist(p, b))[0]!;
        if (dist(nearest, p) < 5) go(nearest.id.slice(5));
        else go('', pt(Math.round(p.x), Math.round(p.y)));
      };
      return;
    }
    case 'ponte':
      return sheet(
        s.bridge ? 'Ponte restaurada' : 'A ponte partida',
        'Ponte do Ipê  /  Dia ' + d,
        txt(
          s.bridge
            ? 'Obra da ' +
                s.bridge +
                '. ' +
                (toll(s) ? 'O pedágio custa 2 moedas até o dia ' + (s.taxEnd - 1) + '.' : 'Passagem livre.')
            : '<b>Dita</b>  “Eu conheço o raso. O que eu não sei é como levar a carroça. Me mostra o caminho até o moinho?”',
        ) +
          (!s.route.length
            ? op(
                'trace',
                'route',
                'Guiar Dita pelo raso',
                high(s)
                  ? 'A água baixa amanhã.'
                  : t.leg
                    ? 'Dita está viajando.'
                    : !room(s)
                      ? 'Amanhã haverá novos fretes.'
                      : 'Você escolhe a trilha. Ganhe 5 moedas.',
                'primary',
                high(s) || !!t.leg || !room(s) || s.trade,
              )
            : op(
                'journal',
                'flag',
                esc(s.routeName || 'Trilha do raso'),
                s.public ? 'Placa pública' : 'Trilha particular',
              )) +
          (!s.bridge
            ? op('policy', 'crown', 'Decidir o futuro da ponte', 'Ouvir a Coroa e as alternativas da vila')
            : '') +
          (!boat(s) ? goTo('cais', 'Trabalhar na balsa do Pacto') : '') +
          (t.leg ? op('trader0', 'eye', 'Acompanhar Dita', t.reason) : '') +
          (!s.trade
            ? act(
                'freight',
                'wheat',
                'Aceitar frete pessoal',
                room(s) ? 'Ganhe 3 moedas no moinho. Pedágio atual de ' + toll(s) + '.' : 'Sem vagas hoje.',
                !room(s),
              )
            : goTo('moinho')) +
          op('map', 'map', 'Explorar o vale'),
      );
    case 'policy':
      return sheet(
        'Quem paga a passagem?',
        'Uma decisão para todo o vale',
        act(
          'policy:coroa',
          'crown',
          'Aceitar a Coroa',
          'Boro abre a ponte em 4,5 s. Pedágio de 2 moedas por frete por quatro dias.',
        ) +
          act(
            'policy:livre',
            'people',
            'Ponte comunitária',
            '6 tábuas e 10 s de trabalho. Travessia livre. Você tem ' + s.planks + ' tábuas.',
            s.planks < 6,
          ) +
          goTo('cais', 'Abrir a balsa do Pacto') +
          goTo('bosque') +
          txt('Se ninguém começar uma alternativa até o terceiro dia, Dita aceitará a oferta da Coroa.'),
      );
    case 'trace': {
      const path = shortcut(guidePoints);
      sheet(
        'Mostre o caminho',
        'Viagem com Dita',
        txt('Use a rota pronta ou toque em até três pontos na área verde para mudar o percurso.') +
          `<canvas id="chart" width="680" height="680"></canvas>` +
          txt(
            path
              ? 'Distância de ' +
                  path.length +
                  ' passos • Cerca de ' +
                  Math.ceil(path.length / 2.3) +
                  ' s de caminhada.'
              : 'Não dá para passar. Escolha outro ponto em terra firme.',
          ) +
          btn('guide', 'walk', 'Seguir pelo raso', 'gold', !path) +
          (guidePoints.length ? btn('undo', 'back', 'Desfazer ponto', 'flat') : ''),
      );
      const map = $<HTMLCanvasElement>('chart');
      mapPaint(map, s, scene.land, true, guidePoints, path ?? []);
      map.onclick = (e) => {
        if (guidePoints.length >= 3) return hint('Limite de três paradas. Desfaça um ponto para mudar.');
        guidePoints.push(
          pt(
            Math.round((e.offsetX * 34) / map.clientWidth + 24),
            Math.round((e.offsetY * 34) / map.clientHeight + 21),
          ),
        );
        show('trace');
      };
      return;
    }
    case 'share':
      return sheet(
        'Posso ensinar aos outros?',
        'Dita  /  +5 moedas',
        txt(
          '“Se a gente puser uma placa, Nilo pode trazer farinha por aqui. Mas qualquer pessoa vai descobrir a passagem.”',
        ) +
          op(
            'share:1',
            'flag',
            'Pôr uma placa',
            'Nilo aprende o trajeto e pode abrir uma estrada.',
            'primary',
          ) +
          op('share:0', 'people', 'Só nós', 'Dita volta pelo raso. Você decide depois se quer divulgar.'),
        true,
      );
    case 'trader0':
    case 'trader1': {
      const i = +id.slice(-1),
        npc = s.traders[i]!;
      return sheet(
        npc.name,
        'Viagem no vale',
        txt(
          npc.reason +
            ' • ' +
            npc.cargo +
            (npc.cargo === 1 ? ' saco. ' : ' sacos. ') +
            (npc.leg === 'back'
              ? 'Voltando para Brumavale.'
              : npc.leg === 'home'
                ? 'Voltando à praça.'
                : npc.leg === 'arrive'
                  ? 'Indo à ponte.'
                  : npc.leg
                    ? 'A caminho do moinho.'
                    : 'Na margem.'),
        ) +
          op('watch:' + i, 'eye', 'Acompanhar com a câmera') +
          (i
            ? ''
            : act(
                'escort',
                'shield',
                'Escoltar Dita',
                'Aproxime-se a até quatro passos enquanto ela viaja.',
                dist(s.hero, npc) > 4 || !['out', 'back'].includes(npc.leg) || s.escort || s.trade,
              )) +
          goTo('ponte'),
      );
    }
    case 'road':
      return sheet(
        'Uma estrada tem seu nome',
        'Três entregas  /  Dois viajantes',
        txt('“Fui perguntar por onde o moço da farinha veio. Todo mundo respondeu a mesma coisa.” — Rosa') +
          txt(
            (s.stall ? 'Rosa abriu' : 'Rosa vai abrir') +
              ' uma banca junto ao raso. Você pode escolher o que escrever na placa.',
          ) +
          '<label for="roadname">Nome da estrada</label><input id="roadname" maxlength="26" value="' +
          esc(s.routeName) +
          '">' +
          btn('nameRoad', 'flag', 'Gravar na placa', 'gold') +
          op('go:raso', 'walk', 'Visitar o caminho'),
      );
    case 'journal':
      return sheet(
        'Livro de passagens',
        'Dia ' + d + '  /  ' + s.feats.length + (s.feats.length === 1 ? ' feito' : ' feitos'),
        (s.route.length
          ? txt(
              '<b>' +
                esc(s.routeName || 'Passo das Pedras') +
                '</b> • ' +
                s.uses +
                (s.uses === 1 ? ' entrega' : ' entregas') +
                ' por ' +
                s.users.length +
                (s.users.length === 1 ? ' viajante.' : ' viajantes.') +
                (s.routeName ? '' : ' Três entregas por duas pessoas dão seu nome à estrada.'),
            ) +
            (s.routeName ? op('road', 'quill', 'Batizar a estrada', esc(s.routeName)) : '') +
            (s.stall ? goTo('raso', 'Visitar a banca de Rosa') : '') +
            act(
              'sign',
              'flag',
              s.public ? 'Retirar a placa' : 'Tornar a trilha pública',
              s.knows ? 'Nilo já aprendeu a rota.' : 'Só Dita conhece este caminho.',
            )
          : goTo('ponte', 'Descobrir uma rota')) +
          op('watch:0', 'eye', 'Onde está Dita?', t.reason) +
          (s.traders[1]!.leg ? op('watch:1', 'eye', 'Onde está Nilo?', s.traders[1]!.reason) : '') +
          op(
            'chronicle',
            'quill',
            'Contar minha história',
            s.feats.length >= 3 ? 'Ler a crônica de Brumavale' : s.feats.length + '/3 feitos necessários',
            '',
            s.feats.length < 3,
          ) +
          group('Últimas notícias') +
          s.journal.map((m) => '<p class="entry">' + esc(m) + '</p>').join(''),
      );
    case 'chronicle':
      return sheet(
        'A vida de ' + esc(s.name),
        'Crônica de Brumavale',
        txt(
          'No primeiro dia, ' +
            esc(s.name) +
            ' encontrou uma ponte partida. ' +
            (s.route.length
              ? 'Dita ainda se lembra de quem lhe mostrou o raso. '
              : 'A vila buscou sua própria saída. ') +
            (s.bridge ? 'A ponte agora pertence à ' + s.bridge + '.' : 'O rio segue sem ponte.'),
        ) +
          s.feats.map((v) => '<div class="achievement">' + I('feat') + esc(v) + '</div>').join('') +
          txt(
            'No dia ' +
              d +
              ', o vale contava com ' +
              s.building.length +
              (s.building.length === 1 ? ' obra sua.' : ' obras suas.') +
              ' Entregas recentes pelo raso • ' +
              s.uses +
              '.',
          ) +
          btn('close', 'walk', 'Continuar minha jornada', 'gold'),
      );
    case 'moinho':
      return site(
        (s.trade
          ? act('unload', 'wheat', 'Entregar o grão', 'Receber 3 moedas pelo frete.')
          : txt('O moinho troca o grão das fazendas pela farinha que alimenta Brumavale.')) +
          op('watch:0', 'eye', 'Ver a viagem de Dita', t.reason) +
          goTo('ponte') +
          goTo('ruinas') +
          goTo('acampa'),
      );
    case 'raso':
      return site(
        (s.routeName ? txt('<b>' + esc(s.routeName) + '</b>') : '') +
          (s.stall
            ? act(
                'stall',
                'shop',
                'Banca de Rosa',
                'Vender um peixe por 6 moedas, uma vez ao dia. Você tem ' + s.fish + '.',
                s.visitStall === day(s) || !s.fish,
              ) + goTo('lago', 'Pescar no lago')
            : '') +
          txt(
            high(s)
              ? 'O rio cobriu as pedras. Amanhã a água baixa.'
              : 'As pedras aparecem na baixa. Só gente a pé pode atravessar.',
          ) +
          goTo('moinho') +
          goTo('ponte'),
      );
    case 'cais':
      return site(
        txt(
          'Téo, do Pacto, precisa de ajuda para manter a travessia gratuita. ' +
            (boat(s)
              ? s.building.includes(5)
                ? 'Seu cais mantém a balsa ativa.'
                : 'Escala garantida até o dia ' + (s.boatEnd - 1) + '.'
              : 'A balsa aguarda trabalho.'),
        ) +
          (!s.building.includes(5)
            ? act(
                'turno',
                'boat',
                'Trabalhar por 7 segundos',
                s.turns ? 'Um turno garante três dias a partir de hoje.' : 'Dois turnos para abrir.',
              )
            : '') +
          goTo('ponte') +
          goTo('refugio'),
      );
    case 'vila':
      return site(
        txt(
          'Farinha no celeiro <b>' +
            s.stock +
            '/8</b>. Entregas hoje <b>' +
            s.delivered +
            '</b>. Amanhã <b>' +
            stock(s) +
            '/8</b>.',
        ) +
          act(
            'buy:food',
            'wheat',
            'Comprar pão',
            price(s.stock) ? price(s.stock) + ' moedas • +15 PV' : 'Sem estoque',
            !s.stock,
          ) +
          act('buy:meds', 'meds', 'Bandagem', '4 moedas • +30 PV') +
          act('buy:planks', 'tree', 'Comprar tábua', '2 moedas') +
          act('buy:stone', 'rock', 'Comprar pedra', '3 moedas') +
          act('buy:sell', 'fish', 'Vender peixe', '3 moedas cada • ' + s.fish + ' disponíveis', !s.fish) +
          goTo('praca'),
      );
    case 'praca': {
      const f = fair(s);
      return site(
        txt(
          'Uma amizade com confiança 2 permite viajar em grupo. Ajude Iara ou conclua guias, fretes e escoltas para Nilo.',
        ) +
          act(
            'gather:ervas',
            'meds',
            'Ajudar Iara com os feridos',
            'Aprenda cura, ganhe uma bandagem e investigue o sino.',
          ) +
          [0, 1]
            .map((i) =>
              act(
                'ally::' + i,
                'ally',
                (s.recruit[i] ? 'Dispensar ' : 'Recrutar ') + villagers[i],
                (i ? 'Cura' : 'Combate') + ' • Confiança ' + s.favor[i] + '/2',
                s.favor[i] !== 2,
              ),
            )
            .join('') +
          (f >= 0
            ? act(
                'festival',
                'shop',
                fairs[f]!,
                ['Tenha um abrigo', 'Mostre o fragmento', 'Entregue duas pedras', 'Entregue dois peixes'][
                  f
                ] + ' • +8 moedas',
                s.fairDay === d,
              )
            : txt('Próxima feira nos dias 6 e 7 da semana.')) +
          goTo('vila'),
      );
    }
    case 'roca':
    case 'bosque':
    case 'lago':
    case 'pedra': {
      const names: Record<string, string[]> = {
        roca: ['roca', 'Ajudar na colheita', '+4 moedas e um pão'],
        bosque: ['lenha', 'Recolher lenha', '+4 lenhas'],
        lago: ['peixe', 'Pescar', '+2 peixes'],
        pedra: ['pedra', 'Recolher pedras', '+3 pedras'],
      };
      const [job, label, reward] = names[id]!,
        count = s.visits.filter((v) => v === job).length,
        cap = id === 'bosque' && s.building.includes(2) ? 6 : 3;
      return site(
        act(
          'gather:' + job,
          loc(id).icon,
          label!,
          reward + ' • 4 s • ' + (cap - count) + ' turnos restantes',
          count >= cap,
        ) +
          (id === 'bosque' ? saw() : '') +
          goTo('vila') +
          op('time', 'moon', 'Ver calendário e dormir'),
      );
    }
    case 'ruinas':
      return site(
        s.fragment
          ? txt('Um nome voltou à memória dos exilados. Você carrega um fragmento arcano.')
          : txt(
              'O sino chama os nomes dos antigos exilados. Só Ana não responde. Iara conhece a história.',
            ) +
              act(
                'spirit',
                'star',
                'Restituir o azulejo',
                'Requer a ajuda de Iara e água baixa.',
                !s.tile || high(s),
              ) +
              act('attack::3', 'swords', 'Enfrentar o espírito', 'A chama violeta ignora armadura.') +
              goTo('praca'),
      );
    case 'acampa':
    case 'chest':
      return site(
        txt(
          'Os saqueadores guardam um baú. Toque em um inimigo para focar o ataque. Use Ordens para recuar.',
        ) +
          s.enemies
            .slice(0, 3)
            .map((e, i) =>
              e.hp
                ? act('attack::' + i, 'swords', 'Enfrentar ' + enemyNames[i], 'Vida ' + Math.ceil(e.hp))
                : '',
            )
            .join('') +
          (s.box
            ? txt('O tesouro é seu.')
            : id === 'chest'
              ? act('chest', 'box', 'Abrir o baú')
              : op('chest', 'box', 'Ir até o baú')) +
          goTo('moinho'),
      );
    case 'refugio':
    case 'build':
      return buildingPanel();
    case 'bag':
      return sheet(
        'Bolsa de viagem',
        s.coins + ' moedas',
        inventory() +
          act('eat:meds', 'meds', 'Bandagem × ' + s.meds, 'Recupera 30 PV fora de combate', !s.meds) +
          act('eat:food', 'wheat', 'Pão × ' + s.food, 'Recupera 15 PV', !s.food) +
          act('eat:fish', 'fish', 'Peixe × ' + s.fish, 'Comer ou vender em Brumavale', !s.fish) +
          saw() +
          goTo('vila'),
      );
    case 'profile':
      return sheet(
        esc(s.name),
        jobs[s.role]!.name + '  /  ' + A.races.find((r) => r.id === s.appearance.raceId)?.name,
        txt(
          Math.ceil(s.hp) +
            '/' +
            attrs(s).maxHp +
            ' PV • ' +
            Math.floor(s.mp) +
            '/' +
            attrs(s).maxMana +
            ' PM • ' +
            attrs(s).armor +
            ' de armadura',
        ) +
          group('Atributos • ' + s.points + ' pontos livres') +
          '<div class="places">' +
          (['for', 'agi', 'vig', 'men'] as const)
            .map((k, i) =>
              btn(
                'act:point:' + k,
                'plus',
                ['Força', 'Agilidade', 'Vigor', 'Mente'][i] + ' ' + s.stats[k],
                '',
                !s.points,
              ),
            )
            .join('') +
          '</div>' +
          group('Prática') +
          txt(skills.map((v, i) => v + ' ' + s.skill[i]).join('  /  ')) +
          txt('Ganhe um ponto ao atingir 5 feitos por área. Até dois avanços por dia em cada prática.') +
          op('orders', 'shield', 'Técnicas e ordens'),
      );
    case 'orders':
      return sheet(
        'Ordens',
        posture[s.stance] + '  /  ' + (combat(s) ? 'Em combate' : 'Em segurança'),
        txt(
          'Defensiva reage a ameaças. Agressiva persegue inimigos. Passiva prioriza a fuga. Toque em um inimigo no mapa para atacar.',
        ) +
          '<div class="classlist">' +
          posture
            .map((v, i) =>
              btn('act:stance::' + i, ['shield', 'swords', 'walk'][i]!, v, i === s.stance ? 'active' : ''),
            )
            .join('') +
          '</div>' +
          row(
            btn('act:hold', 'flag', s.hold ? 'Liberar' : 'Manter posição'),
            btn('act:retreat', 'walk', 'Retirar'),
          ) +
          act('cancel', 'x', s.trade ? 'Cancelar o frete' : 'Cancelar ordem') +
          group('Técnicas automáticas  /  ' + s.equipped.length + ' de 3') +
          (s.known
            .map((v) =>
              act(
                'equip:' + v,
                s.equipped.includes(v) ? 'check' : 'plus',
                content.abilities.find((a) => a.id === v)!.name,
                s.equipped.includes(v) ? 'Equipada' : 'Disponível',
              ),
            )
            .join('') || txt('Acompanhe Iara na praça para aprender a curar.')) +
          op('profile', 'user', 'Atributos e prática'),
      );
  }
}

function inventory() {
  const goods = [
    ['coins', s.coins, 'moedas'],
    ['tree', s.wood, 'lenhas'],
    ['hammer', s.planks, 'tábuas'],
    ['rock', s.stone, 'pedras'],
  ];
  return (
    '<div class="goods">' +
    goods.map(([i, q, n]) => '<span>' + I(String(i), 17) + ' ' + q + ' ' + n + '</span>').join('') +
    '</div>' +
    (s.trade ? note('1 saco de grão para o moinho.') : '') +
    (s.fragment
      ? note('Fragmento arcano • Ruínas Arcanas')
      : s.tile
        ? note('Azulejo de Ana • Leve às ruínas na baixa.')
        : '')
  );
}
function saw() {
  return option(
    'act:saw',
    'tree',
    'Serrar uma tábua',
    '2 lenhas' +
      (s.building.includes(3) ? ' • Oficina própria' : ' + 1 moeda') +
      ' • Você tem ' +
      s.wood +
      ' lenhas',
    '',
    s.wood < 2,
  );
}
function buildingPanel() {
  const here = dist(s.hero, loc('refugio')) <= 2.5;
  if (plot === -1 || s.plots.includes(plot)) plot = plots.findIndex((_, i) => !s.plots.includes(i));
  sheet(
    'Várzea do Sino',
    'Construções  /  ' + s.building.length + ' de 7',
    inventory() +
      (here
        ? plot >= 0
          ? group('Escolha o terreno') +
            '<div class="plots">' +
            plots
              .map(
                (p, i) =>
                  `<button class="${plot === i ? 'active' : ''}" style="left:${12 + (p.x - 11) * 4.75}%;top:${14 + (p.y - 42) * 7}%" data-do="plot:${i}" ${s.plots.includes(i) ? 'disabled' : ''}>${s.plots.includes(i) ? I(buildings[s.building[s.plots.indexOf(i)]!]![4]) : i + 1}</button>`,
              )
              .join('') +
            '</div>'
          : ''
        : option(
            'go:refugio',
            'walk',
            'Ir até o refúgio',
            'Aproxime-se do sino para construir.',
            'primary',
          )) +
      buildings
        .map(([title, desc, w, p, icon], i) =>
          option(
            'act:build::' + i,
            icon,
            (s.building.includes(i) ? '✓ ' : '') + title,
            desc + ' ' + w + ' tábuas' + (p ? ' e ' + p + (p === 1 ? ' pedra' : ' pedras') : '') + '.',
            '',
            !here || s.building.includes(i),
          ),
        )
        .join('') +
      (s.building.includes(6)
        ? option('act:ring', 'bell', 'Tocar o sino', 'Reunir os aliados e prever a cheia.', '', !here)
        : '') +
      (s.building.includes(3)
        ? option('act:armor', 'shield', 'Produzir cota de malha', '3 pedras', '', s.armor || !here)
        : '') +
      saw() +
      option('go:bosque', 'tree', 'Buscar lenha') +
      option('go:pedra', 'rock', 'Buscar pedra'),
  );
}
function click(value: string) {
  const [cmd = '', k = '', id = '', n = '0'] = value.split(':');
  if (cmd === 'sound') {
    sound = !sound;
    try {
      localStorage.setItem('m3.som', sound ? 'on' : 'off');
    } catch {}
    if (mode === 'home') welcome();
    else show('menu');
    tone();
    return;
  }
  tone(490, 0.08, 0.035);
  if (cmd === 'close') return close();
  if (cmd === 'home') return welcome();
  if (cmd === 'help') return show('help');
  if (cmd === 'new') return read() ? show('confirm') : creator();
  if (cmd === 'create') return creator();
  if (cmd === 'enter') return start(newGame(name.trim() || 'Lia', { ...lookEdit }, editRole));
  if (cmd === 'resume') {
    const g = read();
    if (g) start(g);
    return;
  }
  if (mode === 'creator') return customize(cmd, k, id);
  if (mode !== 'play') return;
  switch (cmd) {
    case 'title':
      save();
      if (saveOK) welcome();
      break;
    case 'save':
      save();
      if (saveOK) hint('Jornada salva.');
      close();
      break;
    case 'pause':
    case 'speed':
      speed = cmd === 'pause' ? (speed ? 0 : 1) : speed === 2 ? 1 : 2;
      clock.setSpeed(speed);
      lastHUD = '';
      break;
    case 'center':
      scene.follow = true;
      track = -1;
      break;
    case 'zoomIn':
      scene.scale = Math.min(78, scene.scale * 1.18);
      break;
    case 'zoomOut':
      scene.scale = Math.max(19, scene.scale / 1.18);
      break;
    case 'site':
      show(k);
      break;
    case 'go':
      go(k);
      break;
    case 'chest':
      go(cmd, pt(68, 18));
      break;
    case 'plot':
      plot = +k;
      show('build');
      break;
    case 'watch':
      track = +k;
      scene.follow = false;
      close();
      hint('Seguindo ' + s.traders[track]!.name + '. Toque na mira para voltar.');
      break;
    case 'trace':
      guidePoints = [];
      show('trace');
      break;
    case 'undo':
      guidePoints.pop();
      show('trace');
      break;
    case 'guide':
      scene.follow = true;
      track = -1;
      send({ type: 'guide', points: guidePoints });
      break;
    case 'share':
      send({ type: 'share', n: +k });
      speed = 1;
      clock.setSpeed(1);
      break;
    case 'nameRoad':
      send({ type: 'rename', id: $<HTMLInputElement>('roadname').value });
      break;
    case 'cancel':
      send({ type: 'cancel' });
      break;
    case 'act': {
      track = -1;
      scene.follow = true;
      const after = ['saw', 'buy', 'point', 'equip', 'stance', 'ally', 'eat'].includes(k) ? panel : '';
      send({ type: k, id, n: +n, plot }, after);
      break;
    }
    default:
      show(cmd);
  }
}
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-do]');
  if (el && !el.hasAttribute('disabled')) click(el.dataset.do!);
  else if (e.target === veil && panel !== 'share') close();
});
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'Escape' && panel && panel !== 'share') close();
  else if (mode === 'play' && !panel) {
    const key = (
      { ' ': 'pause', m: 'map', b: 'bag', j: 'journal', Escape: 'menu', Enter: 'center' } as Record<
        string,
        string
      >
    )[e.key];
    if (key) {
      e.preventDefault();
      click(key);
    }
  }
});
document.addEventListener('visibilitychange', () => {
  if (mode === 'play' && document.hidden) {
    save();
    clock.setSpeed(0);
  }
  if (!document.hidden && !panel) clock.setSpeed(speed);
});
window.addEventListener('pagehide', () => {
  if (mode === 'play') save();
});
let stamp = performance.now(),
  lastSave = 0;
function frame(t: number) {
  const delta = t - stamp;
  stamp = t;
  if (
    mode === 'play' &&
    !document.hidden &&
    (!panel || scene.w === 0 || scene.w !== innerWidth || scene.h !== innerHeight)
  ) {
    const count = clock.advance(delta);
    for (let i = 0; i < count && !panel; i++) {
      const msg = s.journalId,
        hadOrder = queue.length > 0,
        was = s.hp;
      for (const c of queue) command(s, c);
      queue = [];
      tick(s);
      if (s.hp < was) tone(115, 0.18, 0.06);
      if (s.journalId !== msg) {
        hint(s.journal[0]!.split('   /   ').slice(1).join(' '));
        bell();
      }
      if (s.choose) show('share');
      else if (s.roadNotice && !combat(s) && !s.work && !s.arrive && !waitFor) {
        s.roadNotice = false;
        show('road');
        bell();
      } else if (s.arrive && !s.hero.path.length) {
        const dest = s.arrive;
        s.arrive = '';
        show(dest);
      } else if (waitFor) {
        const p = waitFor;
        waitFor = '';
        show(p);
        if (s.journalId !== msg) hint(s.journal[0]!.split('   /   ').at(-1)!);
      }
      if (hadOrder || msg !== s.journalId || panel || t - lastSave > 8000) {
        save();
        lastSave = t;
      }
      if (sound && t - lastMusic > 5300) {
        const note = [261.6, 293.7, 329.6, 392, 440, 523.25][Math.floor(s.tick / 53) % 6]!;
        tone(note, 2.3, 0.017);
        tone(note * 1.5, 2, 0.009, 0.36);
        lastMusic = t;
      }
    }
    if (track !== -1 && !scene.follow) {
      const x = s.traders[track]!;
      scene.cam = pt(x.x, x.y - 0.5);
    }
    scene.render(s, clock.alpha, (s.tick + clock.alpha) / 10);
    if (!panel) renderHUD();
  }
  requestAnimationFrame(frame);
}
welcome();
requestAnimationFrame(frame);
