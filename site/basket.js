export function decodeBasket(value) {
  try {
    const pair = JSON.parse(value);
    if (
      Array.isArray(pair) &&
      pair.length === 2 &&
      pair.every(
        (list, i) =>
          Array.isArray(list) &&
          list.length === 3 &&
          list.every(
            (n) => Number.isSafeInteger(n) && n >= 0 && (i === 1 || n <= 99),
          ),
      )
    )
      return pair;
  } catch {
    // Discard malformed local data without blocking the storefront.
  }
  return [
    [0, 0, 0],
    [0, 0, 0],
  ];
}
