import { MAX_CACHE_ENTRIES } from '../config/constants.js';

/**
 * Bounded in-memory TTL cache with LRU eviction on insert.
 */
export class TtlCache {
  /**
   * @param {object} [options]
   * @param {number} [options.defaultTtlMs=600000] Default TTL in milliseconds.
   * @param {number} [options.maxEntries=250] Maximum entries retained before evicting oldest.
   */
  constructor({ defaultTtlMs = 600000, maxEntries = MAX_CACHE_ENTRIES } = {}) {
    this.defaultTtlMs = defaultTtlMs;
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  /**
   * Retrieves a non-expired value from the cache.
   * @param {string} key Cache key.
   * @returns {*} Cached value or undefined if missing/expired.
   */
  get(key) {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh insertion order for simple LRU behavior.
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /**
   * Stores a value with an optional custom TTL.
   * @param {string} key Cache key.
   * @param {*} value Value to cache.
   * @param {number} [ttlMs] Optional override TTL in milliseconds.
   */
  set(key, value, ttlMs = this.defaultTtlMs) {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * Clears all cached entries.
   */
  clear() {
    this.store.clear();
  }

  /**
   * Returns current entry count (including unexpired entries).
   * @returns {number}
   */
  size() {
    return this.store.size;
  }
}
