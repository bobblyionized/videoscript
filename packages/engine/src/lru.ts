/**
 * A cache with a budget in bytes that forgets what was used longest ago.
 *
 * It holds values that own something outside the garbage collector's reach (a
 * GPU texture), so nothing leaves it silently: every value it drops, whether
 * to make room, because its key was set again, or on `clear`, is handed to
 * `onEvict` exactly once.
 *
 * Whoever needs several values at once says when it begins to ask for them
 * (`begin`). Until it does so again, none of those it has asked for goes, even
 * if they are more than the budget together: they are all needed, so to throw
 * one out would only have it made again the next time.
 */
export class Lru<K, V> {
  /** Oldest use first: a Map keeps insertion order, and every use re-inserts. */
  private readonly entries = new Map<K, { value: V; bytes: number; round: number }>();
  private readonly maxBytes: number;
  private total = 0;
  /** Counts the calls of `begin`. */
  private round = 0;

  /** A budget that is not a positive number is a budget of zero. */
  constructor(maxBytes: number, private readonly onEvict: (v: V) => void) {
    this.maxBytes = maxBytes > 0 ? maxBytes : 0;
  }

  /** Begins a round: what is used from now on stays until the next. What the last one did not use goes now, as far as it is too much. */
  begin(): void {
    this.evict();
    this.round++;
  }

  /** The value for a key, which becomes the most recently used. */
  get(k: K): V | undefined {
    const entry = this.entries.get(k);
    if (!entry) return undefined;
    entry.round = this.round;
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
    this.entries.set(k, { value: v, bytes: size, round: this.round });
    this.total += size;
    this.evict();
  }

  /** Makes room: the least recently used go first, and never the last one or one of the round under way. */
  private evict(): void {
    for (const [key, entry] of this.entries) {
      if (this.total <= this.maxBytes || this.entries.size <= 1 || (this.round > 0 && entry.round === this.round)) break;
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
