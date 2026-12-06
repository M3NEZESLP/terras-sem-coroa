import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appearanceErrors, appearanceSeed, generateNpc } from '../src/core/appearance';
import { createFromClass, equipmentArmor } from '../src/core/character';
import { gridFromMap } from '../src/core/grid';
import { Simulation } from '../src/core/simulation';
import { attackInterval, derivedStats, magicDamage, physicalDamage } from '../src/core/stats';
import { DEFAULT_APPEARANCE, type Appearance, type Entity } from '../src/core/world';
import { createNewWorld, createTechnicalWorld, E2_NPCS } from '../src/core/worldgen';
import { loadContent } from '../src/data/content';
import { MemoryStorage } from '../src/platform/storage';
import { resolveLook } from '../src/render/character/look';
import { checksum } from '../src/save/checksum';
import { backupKey, SaveManager } from '../src/save/saveManager';

const content = loadContent();
const map = content.maps[0]!;
const grid = gridFromMap(map, content.tiles);
const cls = (id: string) => content.classes.find((c) => c.id === id)!;
const weapon = (id: string | null) => {
  const w = content.items.find((i) => i.id === id);
  return w?.slot === 'arma' ? w : undefined;
};
const make = (classId: string, appearance: Appearance = DEFAULT_APPEARANCE): Entity =>
  createFromClass({ id: 'char.player', kind: 'player', name: 'Teste', pos: { x: 5, y: 5 }, appearance }, cls(classId), content.items);
const statsOf = (e: Entity) => derivedStats(e.attributes!, equipmentArmor(content.items, e.armorId, e.shieldId));
const skinOf = (raceId: string) => content.appearance.races.find((r) => r.id === raceId)!.skins[0]!;

describe('Classes iniciais (TSC-MEC-04)', () => {
  it('as 3 classes têm exatamente 24 pontos', () => {
    const selectable = content.classes.filter((c) => c.selectable);
    expect(selectable.map((c) => c.id)).toEqual(['classe.guerreiro', 'classe.arqueiro', 'classe.mago']);
    for (const c of selectable) {
      const a = c.attributes!;
      expect(a.for + a.agi + a.vig + a.men).toBe(24);
    }
  });

  it('estatísticas derivadas batem com a tabela da TSC-MEC-04', () => {
    const table = {
      'classe.guerreiro': { maxHp: 116, maxMana: 52, manaRegen: 0.9, accuracy: 85, dodge: 12.5, moveSpeed: 2.25, armor: 21.5 },
      'classe.arqueiro': { maxHp: 108, maxMana: 52, manaRegen: 0.9, accuracy: 91, dodge: 17, moveSpeed: 2.4, armor: 5 },
      'classe.mago': { maxHp: 100, maxMana: 92, manaRegen: 1.4, accuracy: 87, dodge: 14, moveSpeed: 2.3, armor: 4.5 },
    };
    for (const [id, expected] of Object.entries(table)) expect(statsOf(make(id))).toEqual(expected);
  });

  it('resultados iniciais de dano, cura e armadura (TSC-MEC-04 itens 3 a 5)', () => {
    const g = make('classe.guerreiro');
    const gDamage = physicalDamage(g.attributes!, weapon(g.weaponId)!.damage);
    expect(gDamage).toBe(30);
    expect(gDamage * 1.6).toBe(48); // Golpe Pesado
    expect(gDamage * 0.8).toBe(24); // Impacto Atordoante
    expect(statsOf(g).armor + 18).toBe(39.5); // com Postura de Ferro

    const a = make('classe.arqueiro');
    expect(physicalDamage(a.attributes!, weapon(a.weaponId)!.damage)).toBe(24);
    expect(attackInterval(a.attributes!, weapon(a.weaponId)!.interval)).toBeCloseTo(1.5, 10);
    expect(weapon(a.weaponId)!.range).toBe(6);

    const m = make('classe.mago');
    expect(physicalDamage(m.attributes!, weapon(m.weaponId)!.damage)).toBe(16);
    expect(magicDamage(m.attributes!, 16)).toBe(34); // Projétil Flamejante
    expect(magicDamage(m.attributes!, 12)).toBe(30); // Lança Glacial
    expect(magicDamage(m.attributes!, 18)).toBe(36); // Toque Restaurador
  });

  it('equipamentos e habilidades iniciais corretos; vida e mana cheias; postura defensiva', () => {
    const g = make('classe.guerreiro');
    expect([g.armorId, g.weaponId, g.shieldId]).toEqual(['armadura.couro', 'arma.espada_ferro', 'escudo.madeira']);
    expect(g.abilities.equipped).toEqual(['habilidade.golpe_pesado', 'habilidade.postura_de_ferro', 'habilidade.impacto_atordoante']);
    const a = make('classe.arqueiro');
    expect([a.armorId, a.weaponId, a.shieldId]).toEqual(['roupa.comum', 'arma.arco_simples', null]);
    expect(a.abilities).toEqual({ known: [], equipped: [null, null, null] });
    const m = make('classe.mago');
    expect(m.abilities.equipped).toEqual(['habilidade.projetil_flamejante', 'habilidade.lanca_glacial', 'habilidade.toque_restaurador']);
    for (const e of [g, a, m]) {
      expect(e.hp).toBe(statsOf(e).maxHp);
      expect(e.mana).toBe(statsOf(e).maxMana);
      expect(e.postureId).toBe('posture.defensive');
      expect(e.speed).toBe(statsOf(e).moveSpeed);
    }
  });

  it('classe "Desconhecida" não pode ser escolhida na criação', () => {
    expect(() => make('classe.desconhecida')).toThrow();
  });
});

describe('Raças (TSC-DIR-03, só aparência)', () => {
  it('qualquer raça com qualquer classe; a raça não muda nenhum número', () => {
    for (const c of content.classes.filter((x) => x.selectable)) {
      const human = make(c.id);
      for (const race of content.appearance.races) {
        const appearance = { ...DEFAULT_APPEARANCE, raceId: race.id, skinColorId: race.skins[0]! };
        expect(appearanceErrors(appearance, content.appearance)).toEqual([]);
        const e = make(c.id, appearance);
        expect(e.attributes).toEqual(human.attributes);
        expect(statsOf(e)).toEqual(statsOf(human));
        expect([e.hp, e.mana, e.speed]).toEqual([human.hp, human.mana, human.speed]);
      }
    }
  });

  it('altura visual fica dentro da faixa da raça e é sempre a mesma para o mesmo personagem', () => {
    for (const race of content.appearance.races) {
      for (let i = 0; i < 30; i++) {
        const who = { id: `npc.${i}`, appearance: { ...DEFAULT_APPEARANCE, raceId: race.id, skinColorId: skinOf(race.id) }, armorId: null, weaponId: null, shieldId: null };
        const h = resolveLook(who, content.appearance, content.items).height;
        expect(h).toBeGreaterThanOrEqual(race.heightMin);
        expect(h).toBeLessThanOrEqual(race.heightMax);
        expect(resolveLook(who, content.appearance, content.items).height).toBe(h);
      }
    }
  });
});

describe('Proteção visível e insígnias (TSC-MEC-03-C)', () => {
  const look = (armorId: string | null, appearance: Appearance = DEFAULT_APPEARANCE) =>
    resolveLook({ id: 'x', appearance, armorId, weaponId: null, shieldId: null }, content.appearance, content.items);

  it('trocar a proteção troca o tronco; a cor do tecido é mantida', () => {
    expect(look('roupa.comum').trunk).toBe('tunica');
    expect(look('armadura.couro_desgastado').trunk).toBe('couro_desgastado');
    expect(look('armadura.couro').trunk).toBe('gibao');
    expect(look('armadura.malha').trunk).toBe('malha');
    expect(look(null).trunk).toBe('tunica');
    const blue = { ...DEFAULT_APPEARANCE, clothColorId: 'cor.tecido_azul' };
    for (const id of ['roupa.comum', 'armadura.couro', 'armadura.malha']) expect(look(id, blue).cloth).toBe('#3d557a');
  });

  it('a insígnia continua depois de trocar a proteção', () => {
    const marked = { ...DEFAULT_APPEARANCE, insigniaId: 'insignia.coroa' };
    for (const id of ['roupa.comum', 'armadura.couro', 'armadura.malha', null]) expect(look(id, marked).insignia?.shape).toBe('vertical');
  });

  it('trocar equipamento não muda a classe de origem nem os atributos', () => {
    const e = make('classe.mago');
    const before = structuredClone(e.attributes);
    e.armorId = 'armadura.malha';
    e.weaponId = 'arma.espada_ferro';
    expect(e.originClassId).toBe('classe.mago');
    expect(e.attributes).toEqual(before);
  });

  it('peça de cabeça é só aparência: nenhuma muda número algum', () => {
    const plain = make('classe.guerreiro');
    for (const h of content.appearance.headgear) {
      const e = make('classe.guerreiro', { ...DEFAULT_APPEARANCE, headgearId: h.id, headgearColorId: 'cor.tecido_cinza' });
      expect(statsOf(e)).toEqual(statsOf(plain));
    }
  });

  it('ID desconhecido na aparência não trava o desenho', () => {
    const broken = { ...DEFAULT_APPEARANCE, raceId: 'raca.sumiu', eyesId: 'olhos.sumiu', hairId: 'cabelo.sumiu' };
    expect(() => look('armadura.sumiu', broken)).not.toThrow();
  });
});

describe('Partida normal, NPCs e cenário técnico', () => {
  const world = (seed: number, classId = 'classe.arqueiro', raceId = 'raca.varkhan') =>
    createNewWorld({ seed, mapId: map.id, grid, npcArchetypes: E2_NPCS, content,
      player: { name: 'Kael', classId, appearance: { ...DEFAULT_APPEARANCE, raceId, skinColorId: skinOf(raceId) } } });

  it('a partida começa com um único personagem do jogador (TSC-MEC-04 item 8)', () => {
    const w = world(11);
    const players = Object.values(w.entities).filter((e) => e.kind === 'player');
    expect(players).toHaveLength(1);
    expect(players[0]!.name).toBe('Kael');
    expect(players[0]!.originClassId).toBe('classe.arqueiro');
    expect(w.scenario).toBe('normal');
  });

  it('NPCs: mesma semente, mesmo mundo; aparência sempre válida', () => {
    expect(checksum(world(321))).toBe(checksum(world(321)));
    for (let seed = 0; seed < 40; seed++) {
      for (const e of Object.values(world(seed).entities)) expect(appearanceErrors(e.appearance, content.appearance)).toEqual([]);
    }
  });

  it('guardas levam a insígnia da Coroa e combatentes a do Pacto; proteção = equipamento', () => {
    const byId = (id: string) => content.archetypes.find((a) => a.id === id)!;
    for (let i = 0; i < 100; i++) {
      const g = generateNpc(appearanceSeed(5, i), byId('arquetipo.guarda'), content.appearance, content.items);
      expect(g.appearance.insigniaId).toBe('insignia.coroa');
      expect(g.loadout.armorId).toBe('armadura.malha');
      const p = generateNpc(appearanceSeed(5, i), byId('arquetipo.combatente_pacto'), content.appearance, content.items);
      expect(p.appearance.insigniaId).toBe('insignia.pacto');
      const race = content.appearance.races.find((r) => r.id === p.appearance.raceId)!;
      expect(race.skins).toContain(p.appearance.skinColorId);
    }
  });

  it('as 4 raças aparecem entre os NPCs', () => {
    const races = new Set<string>();
    for (let seed = 0; seed < 30; seed++) for (const e of Object.values(world(seed).entities)) races.add(e.appearance.raceId);
    expect([...races].sort()).toEqual(['raca.gronn', 'raca.humano', 'raca.sylvari', 'raca.varkhan']);
  });

  it('cenário técnico: Aren, Lysa e Miran com os atributos originais da TSC-MEC-01', () => {
    const w = createTechnicalWorld({ seed: 777, mapId: map.id, grid, content });
    expect(w.scenario).toBe('tecnico');
    const by = (name: string) => Object.values(w.entities).find((e) => e.name === name)!;
    const aren = by('Aren'), lysa = by('Lysa'), miran = by('Miran');
    expect([aren.hp, aren.mana]).toEqual([124, 52]);
    expect([lysa.hp, lysa.mana]).toEqual([100, 52]);
    expect([miran.hp, miran.mana]).toEqual([92, 84]);
    expect(statsOf(aren).armor).toBe(22);
    expect(physicalDamage(aren.attributes!, 14)).toBe(30);
    expect(Object.values(w.entities).filter((e) => e.kind === 'player')).toHaveLength(3);
  });
});

describe('Save da E2', () => {
  it('salvar e carregar preserva nome, raça, classe, atributos, habilidades e aparência', async () => {
    const w = createNewWorld({ seed: 99, mapId: map.id, grid, npcArchetypes: E2_NPCS, content,
      player: { name: 'Ysolde', classId: 'classe.mago', appearance: { ...DEFAULT_APPEARANCE, raceId: 'raca.sylvari', skinColorId: 'cor.pele_sylvari_lago', headgearId: 'cabeca.capuz_pontudo', headgearColorId: 'cor.tecido_roxo' } } });
    const sim = new Simulation(w);
    for (let i = 0; i < 30; i++) sim.step();
    const saves = new SaveManager(new MemoryStorage(), { gameVersion: 't' });
    await saves.save('manual', sim.snapshot());
    const loaded = (await saves.load('manual'))!.world;
    expect(loaded.entities['char.player']).toEqual(sim.world.entities['char.player']);
    expect(checksum(loaded)).toBe(checksum(sim.snapshot()));
  });

  it('save da E1 (formato 2) é migrado: Humano, classe Desconhecida, nada concedido (TSC-MEC-03-C item 6)', async () => {
    const original = readFileSync('tests/fixtures/save_v2_e1.json', 'utf8');
    const old = JSON.parse(original) as { data: { world: { tick: number; entities: Record<string, { pos: unknown; weaponId: unknown }> } } };
    const storage = new MemoryStorage();
    storage.data.set('save:manual:current', original);
    const saves = new SaveManager(storage, { gameVersion: 't', redirects: content.redirects });
    const loaded = (await saves.load('manual'))!;
    const p = loaded.world.entities['char.player']!;
    expect(p.appearance).toEqual({
      raceId: 'raca.humano', skinColorId: 'cor.pele_morena', eyesId: 'olhos.calmo', hairId: 'cabelo.longo', hairColorId: 'cor.cabelo_ruivo',
      clothColorId: 'cor.tecido_verde', headgearId: null, headgearColorId: null, insigniaId: null,
    });
    expect(p.originClassId).toBe('classe.desconhecida');
    expect(p.attributes).toBeNull(); // não reaplica atributos de classe
    expect(p.armorId).toBeNull(); // não concede proteção
    expect(p.weaponId).toBe(old.data.world.entities['char.player']!.weaponId); // arma preservada
    expect(p.abilities).toEqual({ known: [], equipped: [null, null, null] });
    expect(p.pos).toEqual(old.data.world.entities['char.player']!.pos);
    expect(loaded.world.tick).toBe(old.data.world.tick);
    expect(loaded.world.scenario).toBe('normal');
    // NPCs passam a vestir a proteção que a roupa antiga mostrava.
    const bandits = Object.values(loaded.world.entities).filter((e) => e.archetypeId === 'arquetipo.bandido');
    expect(bandits.length).toBeGreaterThan(0);
    for (const b of bandits) expect(b.armorId).toBe('armadura.couro_desgastado');
    for (const e of Object.values(loaded.world.entities)) expect(appearanceErrors(e.appearance, content.appearance)).toEqual([]);
    // Cópia intacta do original foi guardada antes de usar a migração.
    expect(storage.data.get(backupKey('manual', 2))).toBe(original);
    // E o jogo continua rodando com o save migrado.
    const sim = new Simulation(loaded.world, { grid });
    sim.enqueue({ type: 'move', entityId: 'char.player', x: 3, y: 3 });
    for (let i = 0; i < 100; i++) sim.step();
    expect(sim.world.entities['char.player']!.pos).toEqual({ x: 3, y: 3 });
  });

  it('IDs aposentados têm destino (corpo, roupas antigas e cor do sapato)', () => {
    for (const id of ['corpo.masculino', 'corpo.feminino', 'visual.bandido', 'visual.guarda', 'cor.sapato_marrom']) expect(content.redirects[id]).toBeDefined();
  });
});
