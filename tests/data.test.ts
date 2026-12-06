import { describe, expect, it } from 'vitest';
import { rawContent } from '../src/data/content';
import { validateContent, type RawContent } from '../src/schemas/validate';

describe('Dados do jogo', () => {
  it('todo o conteúdo atual é válido', () => {
    const result = validateContent(rawContent);
    expect(result.errors).toEqual([]);
  });
});

describe('Validador', () => {
  const base = () => structuredClone(rawContent) as RawContent & {
    tiles: { id: string }[];
    postures: { id: string; detectionTiles: number }[];
    maps: { legend: Record<string, string>; rows: string[] }[];
    redirects: Record<string, string>;
  };

  it('acusa ID duplicado', () => {
    const raw = base();
    raw.tiles.push({ ...raw.tiles[0]! });
    expect(validateContent(raw).errors.join()).toMatch(/duplicado/);
  });

  it('acusa ID fora do padrão', () => {
    const raw = base();
    raw.tiles[0]!.id = 'Grama Verde';
    expect(validateContent(raw).ok).toBe(false);
  });

  it('acusa referência a tile inexistente', () => {
    const raw = base();
    raw.maps[0]!.legend['.'] = 'tile.nao_existe';
    expect(validateContent(raw).errors.join()).toMatch(/não existe/);
  });

  it('acusa linha de mapa com largura errada', () => {
    const raw = base();
    raw.maps[0]!.rows[2] += '.';
    expect(validateContent(raw).errors.join()).toMatch(/linha 2/);
  });

  it('acusa valor fora da faixa', () => {
    const raw = base();
    raw.postures[0]!.detectionTiles = -3;
    expect(validateContent(raw).ok).toBe(false);
  });

  it('acusa redirecionamento sem destino', () => {
    const raw = base();
    raw.redirects['posture.old'] = 'posture.nao_existe';
    expect(validateContent(raw).errors.join()).toMatch(/redirects/);
  });
});

describe('Validador da E1/E2', () => {
  const base = () => structuredClone(rawContent) as RawContent & {
    archetypes: { id: string; armors: string[]; weapons: string[]; shields: string[]; races: Record<string, number> }[];
    classes: { id: string; shieldId: string | null; weaponId: string | null; attributes: { for: number } | null }[];
    appearance: { races: { skins: string[] }[] };
  };

  it('acusa proteção inexistente num tipo de NPC', () => {
    const raw = base();
    raw.archetypes[0]!.armors.push('armadura.nao_existe');
    expect(validateContent(raw).errors.join()).toMatch(/proteção de tronco/);
  });

  it('acusa raça inexistente num tipo de NPC', () => {
    const raw = base();
    raw.archetypes[0]!.races['raca.nao_existe'] = 1;
    expect(validateContent(raw).errors.join()).toMatch(/raça "raca.nao_existe"/);
  });

  it('acusa escudo junto com arma de duas mãos numa classe', () => {
    const raw = base();
    const mago = raw.classes.find((c) => c.id === 'classe.mago')!;
    mago.shieldId = 'escudo.madeira';
    expect(validateContent(raw).errors.join()).toMatch(/duas mãos/);
  });

  it('acusa classe de criação que não soma 24 pontos (TSC-MEC-04)', () => {
    const raw = base();
    raw.classes.find((c) => c.id === 'classe.guerreiro')!.attributes!.for = 9;
    expect(validateContent(raw).errors.join()).toMatch(/somam 25/);
  });

  it('acusa pele que não existe numa raça', () => {
    const raw = base();
    raw.appearance.races[0]!.skins.push('cor.tecido_azul');
    expect(validateContent(raw).errors.join()).toMatch(/não é uma cor de pele/);
  });
});
