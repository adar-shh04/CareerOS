const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Short age of a moment: "just now", "5 min ago", "yesterday", "3 Dec". */
export function timeAgo(at: string, now: number): string {
  const age = now - Date.parse(at);
  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${String(Math.floor(age / MINUTE))} min ago`;
  if (age < DAY) {
    const hours = Math.floor(age / HOUR);
    return hours === 1 ? "1 hour ago" : `${String(hours)} hours ago`;
  }
  const days = Math.floor(age / DAY);
  if (days === 1) return "yesterday";
  if (days < 7) return `${String(days)} days ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
