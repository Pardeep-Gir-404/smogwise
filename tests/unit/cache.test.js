import { jest } from '@jest/globals';
import { TtlCache } from '../../src/utils/cache.js';

describe('TtlCache', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('stores, retrieves, and expires items by TTL', () => {
    let now = 1000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);

    const cache = new TtlCache({ defaultTtlMs: 500, maxEntries: 3 });
    cache.set('a', 42);
    expect(cache.get('a')).toBe(42);
    expect(cache.get('missing')).toBeUndefined();

    now = 1600;
    expect(cache.get('a')).toBeUndefined();
    expect(cache.size()).toBe(0);
  });

  test('evicts least-recently-used entry when capacity exceeded', () => {
    const cache = new TtlCache({ defaultTtlMs: 10000, maxEntries: 2 });
    cache.set('k1', 1);
    cache.set('k2', 2);
    // Access k1 so k2 becomes least-recently-used
    expect(cache.get('k1')).toBe(1);
    cache.set('k3', 3);

    expect(cache.get('k2')).toBeUndefined();
    expect(cache.get('k1')).toBe(1);
    expect(cache.get('k3')).toBe(3);

    cache.set('k3', 33);
    expect(cache.get('k3')).toBe(33);
    cache.clear();
    expect(cache.size()).toBe(0);
  });
});
