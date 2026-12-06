import type { WorldState } from '../core/world';
import type { KeyValueStorage } from '../platform/storage';
import type { Redirects } from '../schemas/content';
import { checksum } from './checksum';
import { CURRENT_FORMAT_VERSION, migrate, migrations, type MigrationTable } from './migrations';

export const SAVE_FORMAT = 'tsc-save';

/** Envelope de todo save: identifica, versiona e protege os dados. */
export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  formatVersion: number;
  gameVersion: string;
  savedAt: string;
  checksum: string;
  data: SaveData;
}

export interface SaveData {
  world: WorldState;
}

export type SaveSlot = 'manual' | 'auto';
export type LoadSource = 'current' | 'previous';

export interface LoadResult {
  slot: SaveSlot;
  source: LoadSource;
  savedAt: string;
  gameVersion: string;
  world: WorldState;
}

const key = (slot: SaveSlot, kind: 'current' | 'previous' | 'tmp') => `save:${slot}:${kind}`;
/** Cópia intacta de um save de formato antigo, guardada antes da primeira migração. */
export const backupKey = (slot: SaveSlot, formatVersion: number) => `save:${slot}:backup_v${formatVersion}`;

export interface SaveManagerOptions {
  gameVersion: string;
  redirects?: Redirects;
  migrationTable?: MigrationTable;
  now?: () => Date;
}

/**
 * Gravação segura:
 * 1. grava numa área temporária;
 * 2. relê e confere o checksum;
 * 3. move o save atual para "anterior";
 * 4. promove a gravação nova a "atual".
 * Se qualquer passo falhar, o último save válido continua intacto.
 */
export class SaveManager {
  private readonly redirects: Redirects;
  private readonly migrationTable: MigrationTable;
  private readonly now: () => Date;

  constructor(private readonly storage: KeyValueStorage, private readonly options: SaveManagerOptions) {
    this.redirects = options.redirects ?? {};
    this.migrationTable = options.migrationTable ?? migrations;
    this.now = options.now ?? (() => new Date());
  }

  async save(slot: SaveSlot, world: WorldState): Promise<SaveEnvelope> {
    const data: SaveData = { world: structuredClone(world) };
    const envelope: SaveEnvelope = {
      format: SAVE_FORMAT,
      formatVersion: CURRENT_FORMAT_VERSION,
      gameVersion: this.options.gameVersion,
      savedAt: this.now().toISOString(),
      checksum: checksum(data),
      data,
    };
    const text = JSON.stringify(envelope);

    await this.storage.put(key(slot, 'tmp'), text);
    const readBack = await this.storage.get(key(slot, 'tmp'));
    if (readBack === null) throw new Error('gravação temporária não encontrada');
    this.decode(readBack); // lança erro se a releitura não conferir

    const current = await this.storage.get(key(slot, 'current'));
    if (current !== null && this.isValid(current)) {
      await this.storage.put(key(slot, 'previous'), current);
    }
    await this.storage.put(key(slot, 'current'), text);
    await this.storage.delete(key(slot, 'tmp'));
    return envelope;
  }

  /** Carrega o save atual; se estiver corrompido, usa o anterior. */
  async load(slot: SaveSlot): Promise<LoadResult | null> {
    for (const source of ['current', 'previous'] as const) {
      const text = await this.storage.get(key(slot, source));
      if (text === null) continue;
      try {
        const envelope = this.decode(text);
        await this.backupOldFormat(slot, text);
        return {
          slot,
          source,
          savedAt: envelope.savedAt,
          gameVersion: envelope.gameVersion,
          world: envelope.data.world,
        };
      } catch {
        // tenta o próximo
      }
    }
    return null;
  }

  /** O save válido mais recente entre os slots. */
  async loadLatest(): Promise<LoadResult | null> {
    const results = await Promise.all((['manual', 'auto'] as const).map((s) => this.load(s)));
    const valid = results.filter((r): r is LoadResult => r !== null);
    valid.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
    return valid[0] ?? null;
  }

  /**
   * Antes de usar um save migrado, guarda uma cópia do original (se ainda não houver).
   * A migração só roda depois que o save original passou pela conferência do checksum.
   */
  private async backupOldFormat(slot: SaveSlot, text: string): Promise<void> {
    const version = (JSON.parse(text) as { formatVersion?: number }).formatVersion;
    if (typeof version !== 'number' || version >= CURRENT_FORMAT_VERSION) return;
    const k = backupKey(slot, version);
    try {
      if ((await this.storage.get(k)) === null) await this.storage.put(k, text);
    } catch {
      // sem espaço para a cópia: o original continua em "atual"/"anterior" até o próximo save
    }
  }

  private isValid(text: string): boolean {
    try {
      this.decode(text);
      return true;
    } catch {
      return false;
    }
  }

  /** Lê, confere e migra um save. Lança erro se algo não bater. */
  decode(text: string): SaveEnvelope {
    const parsed = JSON.parse(text) as Partial<SaveEnvelope>;
    if (parsed.format !== SAVE_FORMAT) throw new Error('não é um save de Terras Sem Coroa');
    if (typeof parsed.formatVersion !== 'number') throw new Error('save sem versão de formato');
    if (checksum(parsed.data) !== parsed.checksum) throw new Error('save corrompido (checksum não confere)');
    const data = migrate(parsed.data, parsed.formatVersion, CURRENT_FORMAT_VERSION, this.migrationTable) as SaveData;
    applyRedirects(data.world, this.redirects);
    return { ...(parsed as SaveEnvelope), formatVersion: CURRENT_FORMAT_VERSION, data };
  }
}

/** Troca IDs de conteúdo aposentados pelos novos. */
export function applyRedirects(world: WorldState, redirects: Redirects): void {
  const r = (id: string) => redirects[id] ?? id;
  const rn = (id: string | null) => (id === null ? null : r(id));
  for (const entity of Object.values(world.entities)) {
    entity.postureId = r(entity.postureId);
    entity.archetypeId = rn(entity.archetypeId);
    entity.armorId = rn(entity.armorId);
    entity.weaponId = rn(entity.weaponId);
    entity.shieldId = rn(entity.shieldId);
    entity.originClassId = rn(entity.originClassId);
    entity.inventory = entity.inventory.map(r);
    entity.abilities.known = entity.abilities.known.map(r);
    entity.abilities.equipped = entity.abilities.equipped.map(rn);
    const a = entity.appearance;
    a.raceId = r(a.raceId);
    a.skinColorId = r(a.skinColorId);
    a.eyesId = r(a.eyesId);
    a.hairId = rn(a.hairId);
    a.hairColorId = r(a.hairColorId);
    a.clothColorId = r(a.clothColorId);
    a.headgearId = rn(a.headgearId);
    a.headgearColorId = rn(a.headgearColorId);
    a.insigniaId = rn(a.insigniaId);
  }
}
