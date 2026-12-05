/**
 * Armazenamento chave → texto. O jogo só conhece esta interface.
 * Navegador: IndexedDB. APK (futuro): adaptador do Capacitor com o mesmo contrato.
 */
export interface KeyValueStorage {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

/** Armazenamento em memória, usado nos testes. Permite simular falhas de gravação. */
export class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  /** Se definido, put() falha para as chaves em que retornar true. */
  failPut: ((key: string) => boolean) | null = null;

  async get(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }

  async put(key: string, value: string): Promise<void> {
    if (this.failPut?.(key)) throw new Error(`falha simulada ao gravar ${key}`);
    this.data.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }

  async keys(): Promise<string[]> {
    return [...this.data.keys()];
  }
}

const DB_NAME = 'terras-sem-coroa';
const STORE = 'saves';

export class IndexedDbStorage implements KeyValueStorage {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private db(): Promise<IDBDatabase> {
    this.dbPromise ??= new Promise((resolve, reject) => {
      const request = this.factory.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB indisponível'));
    });
    return this.dbPromise;
  }

  private async run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      let result: T;
      request.onsuccess = () => {
        result = request.result;
      };
      // Só considera gravado quando a transação termina por completo.
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error ?? request.error ?? new Error('erro no IndexedDB'));
      tx.onabort = () => reject(tx.error ?? new Error('transação abortada'));
    });
  }

  async get(key: string): Promise<string | null> {
    const value = await this.run('readonly', (s) => s.get(key));
    return typeof value === 'string' ? value : null;
  }

  async put(key: string, value: string): Promise<void> {
    await this.run('readwrite', (s) => s.put(value, key));
  }

  async delete(key: string): Promise<void> {
    await this.run('readwrite', (s) => s.delete(key));
  }

  async keys(): Promise<string[]> {
    const keys = await this.run('readonly', (s) => s.getAllKeys());
    return keys.map(String);
  }
}
