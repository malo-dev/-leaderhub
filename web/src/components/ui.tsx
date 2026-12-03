// SMALL SHARED PIECES — the building blocks of the Cadence design system.
// The class names are copied from the mock-ups in /designtofollownext.

import type { ReactNode } from "react";

/** The frosted-glass card used on every screen. */
export const CARD =
  "rounded-md bg-light-surface-container-lowest/75 backdrop-blur-lg border border-light-surface-container-lowest/80";

export const INPUT =
  "w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 disabled:opacity-60";

export const BUTTON_PRIMARY =
  "inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60 disabled:cursor-not-allowed";

export const ICON_BUTTON_DANGER =
  "rounded text-light-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container disabled:opacity-40";

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <span className="material-symbols-outlined" style={{ fontSize: size }} aria-hidden="true">
      {name}
    </span>
  );
}

/** The Cadence logo square. */
export function BrandMark() {
  return (
    <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-primary text-light-on-primary">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="5" height="12" rx="1.5" fill="currentColor" />
        <rect x="9" y="2" width="5" height="7" rx="1.5" fill="currentColor" opacity="0.65" />
      </svg>
    </span>
  );
}

const BADGE_TONES = {
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  neutral: "bg-light-surface-container text-light-on-surface-variant",
};

export function Badge({ tone, children }: { tone: keyof typeof BADGE_TONES; children: ReactNode }) {
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${BADGE_TONES[tone]}`}
    >
      <span>{children}</span>
    </span>
  );
}

/** Project status -> the right badge colour. */
export function StatusBadge({ status }: { status: string }) {
  const tone = status === "Dans les temps" ? "success" : status === "En revue" ? "warning" : "neutral";
  return <Badge tone={tone}>{status}</Badge>;
}

/** A grey block that pulses while the real content is loading. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block rounded bg-light-surface-container animate-pulse ${className}`} />;
}

/** A small spinning circle for buttons that are working. */
export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="w-4 h-4 rounded-full border-2 border-current border-r-transparent animate-spin"
    />
  );
}

/** Message shown when a list could not be loaded, with a retry button. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className={`${CARD} p-gutter-md flex items-center justify-between gap-gutter-md`}>
      <p className="font-body text-body-md text-light-error">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
      >
        Réessayer
      </button>
    </div>
  );
}

/** "Précédent / Page 2 sur 7 / Suivant" under the paginated lists. */
export function Pagination({
  page,
  pages,
  onChange,
  busy = false,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  busy?: boolean;
}) {
  if (pages <= 1) return null;

  const button =
    "inline-flex items-center gap-1 px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed";

  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-gutter-md">
      <button type="button" className={button} disabled={page <= 1 || busy} onClick={() => onChange(page - 1)}>
        <Icon name="chevron_left" size={16} />
        <span>Précédent</span>
      </button>
      <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" aria-live="polite">
        Page {page} sur {pages}
      </span>
      <button type="button" className={button} disabled={page >= pages || busy} onClick={() => onChange(page + 1)}>
        <span>Suivant</span>
        <Icon name="chevron_right" size={16} />
      </button>
    </nav>
  );
}
