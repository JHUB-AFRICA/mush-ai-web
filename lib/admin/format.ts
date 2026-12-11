const EAT_TIMEZONE = "Africa/Nairobi";

/** Deterministic East Africa Time (EAT, UTC+3) date formatting. */
export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: EAT_TIMEZONE,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const datePart = formatDate(iso);
    const timePart = new Intl.DateTimeFormat("en-KE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: EAT_TIMEZONE,
    }).format(d);
    return `${datePart} · ${timePart}`;
  } catch {
    return iso;
  }
}

export function formatEatClock(nowMs: number, withSeconds = false): string {
  try {
    return new Intl.DateTimeFormat("en-KE", {
      hour: "2-digit",
      minute: "2-digit",
      ...(withSeconds ? { second: "2-digit" } : {}),
      hour12: true,
      timeZone: EAT_TIMEZONE,
    }).format(new Date(nowMs));
  } catch {
    return "";
  }
}

export function relativeDate(iso: string, nowMs?: number): string {
  const referenceNow = nowMs ?? Date.now();
  const diff = referenceNow - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "Just now";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes === 1) return "1 minute ago";
  if (minutes < 60) return `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return "1 hour ago";
  if (hours < 24) return `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return formatDate(iso);
}

/** Cap numeric badges cleanly (e.g. 14 with max 9 -> "9+"). */
export function capBadgeCount(count: number, max = 9): string {
  if (count <= 0) return "0";
  return count > max ? `${max}+` : String(count);
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
