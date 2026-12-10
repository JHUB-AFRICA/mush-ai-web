/** 480000 -> "480,000" (deterministic formatting avoids server/client locale mismatch) */
export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 480000 -> "KSh 480,000" (manual formatting avoids server/client locale mismatch) */
export function formatKsh(amount: number): string {
  return `KSh ${formatNumber(amount)}`;
}
