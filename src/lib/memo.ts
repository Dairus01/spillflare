/** Cache a derived value for as long as its (immutable) snapshot array is in memory. */
export function memoBySource<S extends object, T>(build: (source: S) => T) {
  const cache = new WeakMap<S, T>();
  return (source: S): T => {
    let value = cache.get(source);
    if (value === undefined) {
      value = build(source);
      cache.set(source, value);
    }
    return value;
  };
}

/**
 * Cache results that also depend on a few small arguments, such as a year.
 * Arguments can come from a URL, so the number of kept results is capped.
 */
export function memoByArguments<S extends object, A extends ReadonlyArray<string | number | Date | undefined>, T>(build: (source: S, ...args: A) => T, limit = 64) {
  const cache = new WeakMap<S, Map<string, T>>();
  return (source: S, ...args: A): T => {
    let results = cache.get(source);
    if (!results) cache.set(source, (results = new Map()));
    const key = JSON.stringify(args.map((value) => value ?? null));
    let result = results.get(key);
    if (result === undefined) {
      result = build(source, ...args);
      if (results.size >= limit) results.delete(results.keys().next().value!);
      results.set(key, result);
    }
    return result;
  };
}
