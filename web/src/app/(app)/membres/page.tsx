"use client";

// MEMBRES & RÔLES — mock-up: designtofollownext/membres_r_les_crud_cadence

import { useState, type FormEvent } from "react";
import { BUTTON_PRIMARY, CARD, Icon, ICON_BUTTON_DANGER, INPUT, LoadError, Pagination, Skeleton, Spinner } from "@/components/ui";
import { errorMessage, fieldErrors, plural } from "@/lib/format";
import { useDebounced } from "@/lib/hooks";
import { ROLES, type User } from "@/lib/types";
import {
  useGetMembersQuery,
  useGetMeQuery,
  useInviteMemberMutation,
  useRemoveMemberMutation,
  useUpdateMemberRoleMutation,
} from "@/store/api";

const PAGE_SIZE = 10;
const CELL = "px-gutter-md py-3.5";
const HEAD = "px-gutter-md py-3 font-label text-label-md text-light-on-surface-variant";

export default function MembersPage() {
  const { data: me } = useGetMeQuery();
  const admin = me?.role === "Admin";

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search.trim());
  const members = useGetMembersQuery({ page, limit: PAGE_SIZE, search: debouncedSearch });

  const [updateRole] = useUpdateMemberRoleMutation();
  const [removeMember] = useRemoveMemberMutation();
  const [formOpen, setFormOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Runs one change on a member, showing the row as busy meanwhile.
  async function act(member: User, action: () => Promise<unknown>) {
    setError("");
    setBusyId(member.id);
    try {
      await action();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusyId(null);
    }
  }

  function remove(member: User) {
    if (!window.confirm(`Retirer ${member.name} de l'espace ?`)) return;
    act(member, async () => {
      await removeMember(member.id).unwrap();
      if (members.data?.items.length === 1 && page > 1) setPage(page - 1);
    });
  }

  return (
    <>
      <header className="px-gutter-lg lg:px-section py-gutter-lg border-b border-light-surface-container-lowest/80 bg-light-surface-container-lowest/65 backdrop-blur-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Membres &amp; Rôles</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Gérez les collaborateurs, les accès clients et les permissions de l&apos;espace.
          </p>
        </div>
        {admin && (
          <button type="button" onClick={() => setFormOpen((open) => !open)} aria-expanded={formOpen} className={BUTTON_PRIMARY}>
            <Icon name="person_add" />
            <span>Inviter un membre</span>
          </button>
        )}
      </header>

      <main className="flex-1 px-gutter-lg lg:px-section py-gutter-xl flex flex-col gap-gutter-lg max-w-5xl w-full">
        {formOpen && admin && (
          <InviteForm
            onDone={() => {
              setFormOpen(false);
              setPage(1);
            }}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <label className="relative flex items-center">
            <span className="sr-only">Rechercher un membre</span>
            <span className="text-light-on-surface-variant absolute left-3 pointer-events-none flex">
              <Icon name="search" />
            </span>
            <input
              type="search"
              placeholder="Rechercher un membre..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1); // a new search always starts on the first page
              }}
              className={`${INPUT} w-64 pl-9`}
            />
          </label>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums" aria-live="polite">
            {members.data ? plural(members.data.total, "membre") : "…"}
          </span>
        </div>

        {error && (
          <p role="alert" className="font-body text-body-sm text-light-error">
            {error}
          </p>
        )}

        {members.isError && <LoadError message={errorMessage(members.error)} onRetry={members.refetch} />}

        <section aria-label="Liste des membres" className={`${CARD} overflow-x-auto`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/50 bg-light-surface-container-low">
                <th className={HEAD}>Membre</th>
                <th className={HEAD}>Rôle</th>
                <th className={HEAD}>Statut</th>
                <th className={`${HEAD} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-light-outline-variant/40 transition-opacity duration-state-change ${members.isFetching && !members.isLoading ? "opacity-60" : ""}`}
            >
              {members.isLoading &&
                [0, 1, 2, 3].map((row) => (
                  <tr key={row} aria-hidden="true">
                    <td className={CELL}>
                      <div className="flex items-center gap-gutter-sm">
                        <Skeleton className="w-8 h-8 rounded-full" />
                        <div className="flex flex-col gap-2">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-44" />
                        </div>
                      </div>
                    </td>
                    <td className={CELL}><Skeleton className="h-4 w-24" /></td>
                    <td className={CELL}><Skeleton className="h-5 w-14 rounded-full" /></td>
                    <td className={CELL} />
                  </tr>
                ))}

              {members.data?.items.map((member) => (
                <tr key={member.id} className={busyId === member.id ? "opacity-50" : ""}>
                  <td className={CELL}>
                    <div className="flex items-center gap-gutter-sm">
                      <span
                        className={`w-8 h-8 rounded-full font-label text-label-sm inline-flex items-center justify-center shrink-0 ${member.isOwner ? "bg-light-primary text-light-on-primary" : "bg-light-surface-container text-light-secondary"}`}
                      >
                        {member.initials}
                      </span>
                      <div>
                        <div className="font-title text-title-sm text-light-on-surface">{member.name}</div>
                        <div className="font-body text-body-sm text-light-on-surface-variant">{member.email}</div>
                      </div>
                    </div>
                  </td>

                  <td className={`${CELL} font-body text-body-md text-light-on-surface`}>
                    {admin && !member.isOwner && member.id !== me?.id ? (
                      <select
                        aria-label={`Rôle de ${member.name}`}
                        value={ROLES.includes(member.role as (typeof ROLES)[number]) ? member.role : ""}
                        disabled={busyId === member.id}
                        onChange={(event) => act(member, () => updateRole({ id: member.id, role: event.target.value }).unwrap())}
                        className="-ml-2 py-1 pl-2 pr-8 rounded bg-transparent border border-transparent text-light-on-surface font-body text-body-md hover:border-light-outline-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
                      >
                        {!ROLES.includes(member.role as (typeof ROLES)[number]) && <option value="">{member.role}</option>}
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    ) : (
                      member.role
                    )}
                  </td>

                  <td className={CELL}>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${member.status === "Actif" ? "bg-success-container text-on-success-container" : "bg-warning-container text-on-warning-container"}`}
                    >
                      {member.status}
                    </span>
                  </td>

                  <td className={`${CELL} text-right`}>
                    {member.isOwner ? (
                      <span className="font-label text-label-md text-light-on-surface-variant">Propriétaire</span>
                    ) : admin && member.id !== me?.id ? (
                      <button
                        type="button"
                        onClick={() => remove(member)}
                        disabled={busyId === member.id}
                        aria-label={`Retirer ${member.name}`}
                        className={`p-1.5 inline-flex ${ICON_BUTTON_DANGER}`}
                      >
                        <Icon name="person_remove" />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}

              {members.data?.items.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-gutter-md py-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                    Aucun membre ne correspond à votre recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        <Pagination page={page} pages={members.data?.pages ?? 1} onChange={setPage} busy={members.isFetching} />
      </main>
    </>
  );
}

function InviteForm({ onDone }: { onDone: () => void }) {
  const [invite, { isLoading }] = useInviteMemberMutation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>("Contributeur");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setErrors({});
    setError("");

    try {
      await invite({ name: name.trim(), email: email.trim(), role, password: password || undefined }).unwrap();
      onDone();
    } catch (failure) {
      setErrors(fieldErrors(failure));
      setError(errorMessage(failure));
    }
  }

  return (
    <form onSubmit={submit} className={`animate-surface-enter p-gutter-lg ${CARD} grid grid-cols-1 sm:grid-cols-12 gap-gutter-md items-end`}>
      <label className="sm:col-span-3 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Nom complet</span>
        <input type="text" required autoFocus maxLength={80} placeholder="Ex. Nadia Benali" value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
      </label>
      <label className="sm:col-span-3 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Adresse e-mail</span>
        <input type="email" required maxLength={120} placeholder="nadia@atelier-nord.fr" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
      </label>
      <label className="sm:col-span-2 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Mot de passe provisoire</span>
        <input type="password" minLength={8} maxLength={200} autoComplete="new-password" placeholder="8 caractères min." value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT} />
      </label>
      <label className="sm:col-span-2 flex flex-col gap-1">
        <span className="font-label text-label-md text-light-on-surface">Rôle</span>
        <select value={role} onChange={(e) => setRole(e.target.value)} className={INPUT}>
          {ROLES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-3 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60"
        >
          {isLoading && <Spinner />}
          <span>Ajouter</span>
        </button>
      </div>
      <p className="sm:col-span-12 font-body text-body-sm text-light-on-surface-variant">
        Transmettez ce mot de passe au membre : il pourra se connecter puis le changer dans Paramètres. Sans mot de
        passe, le membre apparaît dans la liste mais ne peut pas se connecter.
      </p>
      {(error || Object.keys(errors).length > 0) && (
        <p role="alert" className="sm:col-span-12 font-body text-body-sm text-light-error">
          {Object.values(errors).join(" · ") || error}
        </p>
      )}
    </form>
  );
}
