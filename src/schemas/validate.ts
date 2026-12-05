import { z } from 'zod';
import { mapSchema, postureSchema, redirectsSchema, tileSchema, type ContentBundle } from './content';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  content: ContentBundle | null;
}

/**
 * Valida todo o conteúdo do jogo. Um build com erro de dados não é publicado:
 * este validador roda nos testes, e os testes bloqueiam a publicação.
 */
export function validateContent(raw: { tiles: unknown; postures: unknown; maps: unknown[]; redirects: unknown }): ValidationResult {
  const errors: string[] = [];

  const parse = <T>(schema: z.ZodType<T>, value: unknown, where: string): T | null => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      errors.push(`${where} › ${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
    }
    return null;
  };

  const tiles = parse(z.array(tileSchema), raw.tiles, 'tiles.json') ?? [];
  const postures = parse(z.array(postureSchema), raw.postures, 'postures.json') ?? [];
  const maps = raw.maps.map((m, i) => parse(mapSchema, m, `maps[${i}]`)).filter((m) => m !== null);
  const redirects = parse(redirectsSchema, raw.redirects, 'redirects.json') ?? {};

  // IDs únicos em todo o jogo.
  const allIds = new Map<string, string>();
  const register = (id: string, where: string) => {
    const previous = allIds.get(id);
    if (previous) errors.push(`ID duplicado "${id}" em ${where} (já existe em ${previous})`);
    else allIds.set(id, where);
  };
  tiles.forEach((t) => register(t.id, 'tiles.json'));
  postures.forEach((p) => register(p.id, 'postures.json'));
  maps.forEach((m) => register(m.id, 'maps'));

  // Mapas: largura uniforme e referências existentes.
  const tileIds = new Set(tiles.map((t) => t.id));
  for (const map of maps) {
    const width = map.rows[0]!.length;
    map.rows.forEach((row, y) => {
      if (row.length !== width) errors.push(`${map.id}: linha ${y} tem ${row.length} tiles, esperado ${width}`);
      for (const symbol of row) {
        if (!(symbol in map.legend)) errors.push(`${map.id}: símbolo "${symbol}" na linha ${y} não está na legenda`);
      }
    });
    for (const [symbol, tileId] of Object.entries(map.legend)) {
      if (!tileIds.has(tileId)) errors.push(`${map.id}: legenda "${symbol}" aponta para "${tileId}", que não existe`);
    }
  }

  // Redirecionamentos: o ID antigo foi aposentado e o novo existe.
  for (const [oldId, newId] of Object.entries(redirects)) {
    if (allIds.has(oldId)) errors.push(`redirects: "${oldId}" ainda existe; só IDs aposentados podem ser redirecionados`);
    if (!allIds.has(newId)) errors.push(`redirects: "${oldId}" aponta para "${newId}", que não existe`);
  }

  return {
    ok: errors.length === 0,
    errors,
    content: errors.length === 0 ? { tiles, postures, maps, redirects } : null,
  };
}
