export function isPriceReduced(current, original) {
  return current != null && original != null && Number(current) < Number(original)
}
