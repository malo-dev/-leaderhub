import type { ApiError } from "./types";

const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" });

function todayIso() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "2026-12-14" -> "14 déc." ; today's date -> "Aujourd'hui" ; no date -> "—". */
export function formatDue(iso: string | null) {
  if (!iso) return "—";
  if (iso === todayIso()) return "Aujourd'hui";

  // Built from the three numbers so the time zone can never shift the day.
  const [year, month, day] = iso.split("-").map(Number);
  return dayMonth.format(new Date(year!, month! - 1, day!));
}

/** "1 projet", "4 projets". */
export function plural(count: number, word: string) {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** The message to show for a failed request. */
export function errorMessage(error: unknown, fallback = "Une erreur est survenue. Réessayez.") {
  const apiError = error as ApiError | undefined;
  if (apiError?.status === "FETCH_ERROR") return "L'API ne répond pas. Vérifiez qu'elle est démarrée.";
  return apiError?.data?.error ?? fallback;
}

/** The per-field messages of a 422 answer ({ name: "…", code: "…" }). */
export function fieldErrors(error: unknown): Record<string, string> {
  return (error as ApiError | undefined)?.data?.details ?? {};
}
