export function page<T>(results: T[]) {
  return {count: results.length, results, next: null, previous: null};
}
