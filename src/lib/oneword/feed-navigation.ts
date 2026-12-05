export function cycleIndex(current: number, length: number, step: -1 | 1): number {
  if (length <= 0) return 0;
  return ((current + step) % length + length) % length;
}
