"use client";

// PARAMÈTRES DU COMPTE — mock-up: designtofollownext/param_tres_d_connexion_cadence

import { useEffect, useState, type FormEvent } from "react";
import { CARD, Icon, INPUT, Spinner } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/format";
import { useLogout } from "@/lib/useLogout";
import type { User } from "@/lib/types";
import {
  useChangePasswordMutation,
  useGetMeQuery,
  useUpdatePreferencesMutation,
  useUpdateProfileMutation,
} from "@/store/api";

const FIELD = INPUT.replace("py-2 ", "py-2.5 ");

export default function SettingsPage() {
  // The app shell only shows this page once the user is loaded.
  const { data: me } = useGetMeQuery();
  if (!me) return null;

  return (
    <>
      <header className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-light-on-surface">Paramètres du compte</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Gérez votre profil, vos préférences de travail et votre session active.
        </p>
      </header>

      <main className="flex-1 px-gutter-lg lg:px-section py-gutter-xl flex flex-col gap-gutter-lg max-w-3xl w-full">
        <ProfileSection me={me} />
        <PreferencesSection me={me} />
        <PasswordSection />
        <SessionSection />
      </main>
    </>
  );
}

function ProfileSection({ me }: { me: User }) {
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const [name, setName] = useState(me.name);
  const [email, setEmail] = useState(me.email);
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);

  // If the profile changes elsewhere (another tab), show the fresh values.
  useEffect(() => {
    setName(me.name);
    setEmail(me.email);
  }, [me.name, me.email]);

  const unchanged = name.trim() === me.name && email.trim() === me.email;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);

    try {
      await updateProfile({ name: name.trim(), email: email.trim() }).unwrap();
      setFeedback({ text: "Modifications enregistrées.", error: false });
    } catch (failure) {
      const details = Object.values(fieldErrors(failure)).join(" · ");
      setFeedback({ text: details || errorMessage(failure), error: true });
    }
  }

  return (
    <section aria-labelledby="profile-heading" className={`p-gutter-lg ${CARD} flex flex-col gap-gutter-md`}>
      <div className="flex items-center gap-gutter-md">
        <span className="w-12 h-12 rounded-full bg-light-primary text-light-on-primary font-headline text-title-md inline-flex items-center justify-center shrink-0">
          {me.initials}
        </span>
        <div>
          <h2 id="profile-heading" className="font-headline text-title-lg text-light-on-surface">
            Identité
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Informations visibles par les membres de votre espace.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">Nom complet</span>
          <input type="text" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={FIELD} />
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface">Adresse e-mail</span>
          <input type="email" required maxLength={120} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
        </label>
        <div className="sm:col-span-2 flex items-center justify-between gap-gutter-md pt-gutter-xs">
          {feedback && (
            <span role="status" className={`font-body text-body-sm ${feedback.error ? "text-light-error" : "text-light-secondary"}`}>
              {feedback.text}
            </span>
          )}
          <button
            type="submit"
            disabled={isLoading || unchanged}
            className="ml-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading && <Spinner />}
            <span>Enregistrer</span>
          </button>
        </div>
      </form>
    </section>
  );
}

function PreferencesSection({ me }: { me: User }) {
  const [updatePreferences] = useUpdatePreferencesMutation();
  const [error, setError] = useState("");

  // The checkbox changes at once (optimistic update in store/api.ts);
  // if the API refuses, it goes back and we say so.
  function toggle(changes: Partial<User["preferences"]>) {
    setError("");
    updatePreferences(changes)
      .unwrap()
      .catch((failure) => setError(errorMessage(failure, "La préférence n'a pas pu être enregistrée.")));
  }

  const checkbox = "h-4 w-4 rounded border-light-outline-variant text-light-primary focus:ring-light-primary";

  return (
    <section aria-labelledby="prefs-heading" className={`p-gutter-lg ${CARD} flex flex-col gap-gutter-md`}>
      <div>
        <h2 id="prefs-heading" className="font-headline text-title-lg text-light-on-surface">
          Préférences
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Notifications et affichage par défaut des tableaux.
        </p>
      </div>

      <div className="flex flex-col gap-gutter-sm divide-y divide-light-outline-variant/40">
        <label className="flex items-center justify-between gap-gutter-md pt-1 cursor-pointer">
          <div>
            <div className="font-title text-title-sm text-light-on-surface">Résumé hebdomadaire par e-mail</div>
            <div className="font-body text-body-sm text-light-on-surface-variant">Recevoir chaque lundi les tâches à échéance.</div>
          </div>
          <input type="checkbox" checked={me.preferences.weeklyDigest} onChange={(e) => toggle({ weeklyDigest: e.target.checked })} className={checkbox} />
        </label>
        <label className="flex items-center justify-between gap-gutter-md pt-gutter-sm cursor-pointer">
          <div>
            <div className="font-title text-title-sm text-light-on-surface">Ouvrir directement sur le dernier Kanban</div>
            <div className="font-body text-body-sm text-light-on-surface-variant">Accéder au tableau actif dès la connexion.</div>
          </div>
          <input type="checkbox" checked={me.preferences.openLastKanban} onChange={(e) => toggle({ openLastKanban: e.target.checked })} className={checkbox} />
        </label>
      </div>

      {error && (
        <p role="alert" className="font-body text-body-sm text-light-error">
          {error}
        </p>
      )}
    </section>
  );
}

function PasswordSection() {
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);

    if (next !== confirm) {
      setFeedback({ text: "Les deux nouveaux mots de passe sont différents.", error: true });
      return;
    }

    try {
      await changePassword({ currentPassword: current, newPassword: next }).unwrap();
      setCurrent("");
      setNext("");
      setConfirm("");
      setFeedback({ text: "Mot de passe modifié.", error: false });
    } catch (failure) {
      const details = Object.values(fieldErrors(failure)).join(" · ");
      setFeedback({ text: details || errorMessage(failure), error: true });
    }
  }

  const fields = [
    { label: "Mot de passe actuel", value: current, set: setCurrent, autoComplete: "current-password" },
    { label: "Nouveau mot de passe", value: next, set: setNext, autoComplete: "new-password" },
    { label: "Confirmer le nouveau", value: confirm, set: setConfirm, autoComplete: "new-password" },
  ];

  return (
    <section aria-labelledby="password-heading" className={`p-gutter-lg ${CARD} flex flex-col gap-gutter-md`}>
      <div>
        <h2 id="password-heading" className="font-headline text-title-lg text-light-on-surface">
          Mot de passe
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">8 caractères au minimum.</p>
      </div>

      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        {fields.map((field) => (
          <label key={field.label} className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">{field.label}</span>
            <input
              type="password"
              required
              minLength={field.autoComplete === "new-password" ? 8 : undefined}
              maxLength={200}
              autoComplete={field.autoComplete}
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
              className={FIELD}
            />
          </label>
        ))}
        <div className="sm:col-span-3 flex items-center justify-between gap-gutter-md pt-gutter-xs">
          {feedback && (
            <span role="status" className={`font-body text-body-sm ${feedback.error ? "text-light-error" : "text-light-secondary"}`}>
              {feedback.text}
            </span>
          )}
          <button
            type="submit"
            disabled={isLoading || !current || !next || !confirm}
            className="ml-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading && <Spinner />}
            <span>Changer le mot de passe</span>
          </button>
        </div>
      </form>
    </section>
  );
}

function SessionSection() {
  const { logout, loggingOut } = useLogout();

  return (
    <section
      aria-labelledby="session-heading"
      className="p-gutter-lg rounded-md bg-light-surface-container-lowest/75 backdrop-blur-lg border border-light-error/30 flex flex-col gap-gutter-md"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div>
          <h2 id="session-heading" className="font-headline text-title-lg text-light-on-surface">
            Session &amp; Déconnexion
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Connecté sur cet appareil · Session chiffrée active.
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-error-container text-light-on-error-container font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-error hover:text-light-on-error focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-error disabled:opacity-60"
        >
          <Icon name="logout" />
          <span>Se déconnecter</span>
        </button>
      </div>
      {loggingOut && (
        <p role="status" className="p-3 rounded bg-light-surface-container-low font-body text-body-sm text-light-on-surface">
          Fermeture de la session. Redirection vers l&apos;écran de connexion…
        </p>
      )}
    </section>
  );
}
