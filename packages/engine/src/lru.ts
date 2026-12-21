/**
 * A cache with a budget in bytes that forgets what was used longest ago.
 *
 * It holds values that own something outside the garbage collector's reach (a
 * GPU texture), so nothing leaves it silently: every value it drops, whether
 * to make room, because its key was set again, or on `clear`, is handed to
 * `onEvict` exactly once.
 */
export class Lru<K, V> {
  /** Oldest use first: a Map keeps insertion order, and every use re-inserts. */
  private readonly entries = new Map<K, { value: V; bytes: number }>();
  private readonly maxBytes: number;
  private total = 0;

  /** A budget that is not a positive number is a budget of zero. */
  constructor(maxBytes: number, private readonly onEvict: (v: V) => void) {
    this.maxBytes = maxBytes > 0 ? maxBytes : 0;
  }

  /** The value for a key, which becomes the most recently used. */
  get(k: K): V | undefined {
    const entry = this.entries.get(k);
    if (!entry) return undefined;
    this.entries.delete(k);
    this.entries.set(k, entry);
    return entry.value;
  }

  /**
   * Stores a value as the most recently used, then evicts the least recently
   * used entries until the total is back within the budget.
   *
   * The entry just set is never evicted, even when it alone passes the budget:
   * whoever set it is about to use it, and a cache that cannot hold the one
   * thing in use would make its owner rebuild that thing on every call.
   *
   * A value already held under the key is evicted, unless it is this value.
   */
  set(k: K, v: V, bytes: number): void {
    const size = bytes > 0 && Number.isFinite(bytes) ? bytes : 0;
    const old = this.entries.get(k);
    if (old) {
      this.entries.delete(k);
      this.total -= old.bytes;
      if (old.value !== v) this.onEvict(old.value);
    }
    this.entries.set(k, { value: v, bytes: size });
    this.total += size;

    for (const [key, entry] of this.entries) {
      if (this.total <= this.maxBytes || this.entries.size <= 1) break;
      this.entries.delete(key);
      this.total -= entry.bytes;
      this.onEvict(entry.value);
    }
  }

  /** Evicts everything, least recently used first. */
  clear(): void {
    const all = [...this.entries.values()];
    this.entries.clear();
    this.total = 0;
    for (const entry of all) this.onEvict(entry.value);
  }

  /** The bytes held now. */
  get bytes(): number {
    return this.total;
  }

  /** How many entries are held now. */
  get size(): number {
    return this.entries.size;
  }
}
