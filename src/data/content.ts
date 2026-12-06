import tiles from '../../data/tiles.json';
import postures from '../../data/postures.json';
import testMap from '../../data/maps/test.json';
import redirects from '../../data/redirects.json';
import appearance from '../../data/appearance.json';
import items from '../../data/items.json';
import archetypes from '../../data/archetypes.json';
import abilities from '../../data/abilities.json';
import classes from '../../data/classes.json';
import testChars from '../../data/testchars.json';
import { validateContent } from '../schemas/validate';
import type { ContentBundle } from '../schemas/content';

export const rawContent = { tiles, postures, maps: [testMap], redirects, appearance, items, archetypes, abilities, classes, testChars };

/** Carrega e valida o conteúdo. Com erro, o jogo não inicia e mostra a lista. */
export function loadContent(): ContentBundle {
  const result = validateContent(rawContent);
  if (!result.ok || !result.content) {
    throw new Error(`Dados inválidos:\n${result.errors.join('\n')}`);
  }
  return result.content;
}
