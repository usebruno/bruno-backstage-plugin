class LRUCache<V> {
  cache: Map<string, V>;
  maxCacheSize: number;
  constructor(maxCacheSize: number) {
    this.cache = new Map<string, V>();
    this.maxCacheSize = maxCacheSize;
  }

  lruSet(key: string, value: V) {
    this.cache.delete(key);
    this.cache.set(key, value);
    if (this.cache.size > this.maxCacheSize) {
      this.cache.delete(this.cache.keys().next().value as string);
    }
  }

  lruRead(key: string): V | undefined {
    const value = this.cache.get(key);
    if (value !== undefined) {
      this.cache.delete(key);
      this.cache.set(key, value);
    }
    return value;
  }

  lruDelete(key: string): boolean {
    return this.cache.delete(key);
  }
}

export default LRUCache;
