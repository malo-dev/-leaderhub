"use client";

// CONNEXION — mock-up: designtofollownext/connexion_cadence

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { BrandMark, Badge, Icon, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/format";
import type { User } from "@/lib/types";
import { useGetMeQuery, useLoginMutation } from "@/store/api";
import { readLastProjectId } from "@/store/uiSlice";

const FIELD =
  "w-full py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant/70 font-body text-body-md transition-colors duration-state-change ease-state-change focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary/15";
const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary";
const PREVIEW_CARD =
  "p-gutter-md rounded-md bg-light-surface-container-lowest/75 backdrop-blur-lg border border-light-surface-container-lowest/80 shadow-[0_8px_24px_-4px_rgba(26,27,34,0.06)] flex flex-col gap-gutter-sm";

/** Where to go after login: the last board if the user asked for it. */
function landingPage(user: User) {
  const last = readLastProjectId();
  return user.preferences.openLastKanban && last ? `/kanban/${last}` : "/projets";
}

export default function LoginPage() {
  const router = useRouter();
  const me = useGetMeQuery();
  const [login, { isLoading }] = useLoginMutation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);

  // Already logged in? No need to show the form.
  useEffect(() => {
    if (me.data) router.replace(landingPage(me.data));
  }, [me.data, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setFeedback({ text: "Veuillez renseigner votre adresse e-mail et votre mot de passe.", error: true });
      return;
    }

    try {
      await login({ email: email.trim(), password }).unwrap();
      setFeedback({ text: "Connexion validée. Ouverture de votre espace Cadence…", error: false });
      // The effect above does the redirect as soon as the user is in the cache.
    } catch (error) {
      setFeedback({ text: errorMessage(error, "Connexion impossible."), error: true });
    }
  }

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-mesh-teal/80 blur-3xl" />
        <div className="absolute top-1/3 right-1/4 w-[28rem] h-[28rem] rounded-full bg-mesh-rose/70 blur-3xl" />
        <div className="absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-mesh-peach/90 blur-3xl" />
      </div>

      <div className="relative z-10 min-h-screen grid grid-cols-1 lg:grid-cols-12">
        <main className="lg:col-span-5 bg-light-surface-container-lowest/75 backdrop-blur-xl flex flex-col justify-between px-gutter-lg py-gutter-xl sm:px-section sm:py-section border-r border-light-surface-container-lowest/80 shadow-[0_8px_32px_rgba(30,64,175,0.06)]">
          <header className="flex items-center justify-between">
            <span className="inline-flex items-center gap-gutter-sm">
              <BrandMark />
              <span className="font-title text-title-md text-light-on-surface tracking-tight">Cadence</span>
            </span>
            <span className="font-label text-label-md text-light-on-surface-variant">v2.4</span>
          </header>

          <section className="w-full max-w-sm mx-auto my-gutter-xl flex flex-col gap-gutter-lg" aria-labelledby="login-heading">
            <div className="flex flex-col gap-gutter-xs">
              <h1 id="login-heading" className="font-headline text-headline-lg text-light-on-surface text-balance">
                Connexion à votre espace
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                Retrouvez vos projets, vos colonnes Kanban et vos échéances en toute clarté.
              </p>
            </div>

            <form onSubmit={submit} className="flex flex-col gap-gutter-md" noValidate>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Adresse e-mail</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="camille@atelier-nord.fr"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={`${FIELD} px-3`}
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <label htmlFor="password-input" className="font-label text-label-md text-light-on-surface">
                    Mot de passe
                  </label>
                  <span className="font-label text-label-md text-light-on-surface-variant" title="Demandez à un administrateur de votre espace.">
                    Mot de passe oublié ?
                  </span>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="password-input"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={`${FIELD} pl-3 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    className={`absolute right-2 p-1 rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface ${FOCUS_RING}`}
                  >
                    <Icon name={showPassword ? "visibility_off" : "visibility"} />
                  </button>
                </div>
              </div>

              {feedback && (
                <p role="status" className={`font-body text-body-sm ${feedback.error ? "text-light-error" : "text-light-secondary"}`}>
                  {feedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container mt-gutter-xs disabled:opacity-70 ${FOCUS_RING}`}
              >
                {isLoading && <Spinner />}
                <span>{isLoading ? "Connexion…" : "Se connecter"}</span>
              </button>

              {/* Shown as in the mock-up; Google sign-in is not connected yet. */}
              <div className="flex items-center gap-gutter-md my-gutter-xs" aria-hidden="true">
                <span className="h-px flex-1 bg-light-outline-variant/60" />
                <span className="font-label text-label-md text-light-on-surface-variant">ou</span>
                <span className="h-px flex-1 bg-light-outline-variant/60" />
              </div>
              <button
                type="button"
                disabled
                title="Bientôt disponible"
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg disabled:cursor-not-allowed"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                </svg>
                <span>Continuer avec Google</span>
              </button>
            </form>
          </section>

          <footer className="flex items-center justify-between gap-gutter-md text-light-on-surface-variant">
            <p className="font-body text-body-sm">
              Nouveau sur Cadence ?
              <span className="font-label text-light-primary ml-1">Créer un espace</span>
            </p>
            <span className="font-label text-label-md text-light-on-surface-variant">Sécurisé · TLS 1.3</span>
          </footer>
        </main>

        {/* Right column: a calm, static preview of a board (decoration only). */}
        <aside
          className="hidden lg:flex lg:col-span-7 bg-light-surface-container-lowest/25 backdrop-blur-md flex-col justify-center p-section"
          aria-label="Aperçu de l'espace de travail Cadence"
        >
          <div className="w-full max-w-2xl mx-auto flex flex-col gap-gutter-lg">
            <div className="flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-secondary">Aperçu de l&apos;espace</span>
                <h2 className="font-headline text-title-lg text-light-on-surface">Refonte Identité Studio · Sprint Q4</h2>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">12 tâches</span>
                <Badge tone="success">Dans les temps</Badge>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-gutter-lg items-start">
              <div className="bg-light-surface-container-lowest/45 backdrop-blur-lg rounded-md p-gutter-md flex flex-col gap-gutter-sm border border-light-surface-container-lowest/75">
                <PreviewColumnTitle title="À faire" count={2} />
                <PreviewCard id="CAD-14" tag="Design" title="Finaliser la grille typographique" text="Vérifier les contrastes sur fond clair avant revue client." due="12 déc." who="CL" />
                <PreviewCard id="CAD-16" tag="Produit" title="Rédiger les notes de version" due="15 déc." who="LM" secondary />
              </div>
              <div className="bg-light-surface-container/70 rounded-md p-gutter-md flex flex-col gap-gutter-sm border border-light-outline-variant/40">
                <PreviewColumnTitle title="En cours" count={1} />
                <PreviewCard id="CAD-18" review title="Flux de déconnexion sécurisé" text="Invalider le jeton de session et rediriger vers l'accueil." due="Aujourd'hui" who="CL" />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

function PreviewColumnTitle({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center justify-between gap-gutter-sm px-1 pb-1">
      <span className="font-title text-title-sm text-light-on-surface">{title}</span>
      <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-light-surface-container-lowest text-light-on-surface-variant font-mono text-mono-sm tabular-nums">
        {count}
      </span>
    </div>
  );
}

function PreviewCard(props: {
  id: string;
  title: string;
  due: string;
  who: string;
  tag?: string;
  text?: string;
  review?: boolean;
  secondary?: boolean;
}) {
  return (
    <article className={PREVIEW_CARD}>
      <header className="flex items-center justify-between gap-gutter-sm">
        <span className="font-mono text-mono-sm text-light-on-surface-variant">{props.id}</span>
        {props.review ? (
          <Badge tone="warning">En revue</Badge>
        ) : (
          <span className="font-label text-label-sm px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant">
            {props.tag}
          </span>
        )}
      </header>
      <div>
        <h3 className="font-title text-title-sm text-light-on-surface">{props.title}</h3>
        {props.text && <p className="font-body text-body-sm text-light-on-surface-variant mt-1">{props.text}</p>}
      </div>
      <footer className="flex items-center justify-between pt-1">
        <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">{props.due}</span>
        <span
          className={`w-6 h-6 rounded-full bg-light-surface-container font-label text-label-sm inline-flex items-center justify-center ${props.secondary ? "text-light-secondary" : "text-light-primary"}`}
        >
          {props.who}
        </span>
      </footer>
    </article>
  );
}
