"use client";

// "Tableau Kanban" in the sidebar has no board of its own: it opens the last
// board visited, or the first project when there is none yet.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoadError, Skeleton } from "@/components/ui";
import { errorMessage } from "@/lib/format";
import { useGetProjectsPageQuery } from "@/store/api";
import { readLastProjectId } from "@/store/uiSlice";

export default function KanbanIndexPage() {
  const router = useRouter();
  const [lastId, setLastId] = useState<number | null | undefined>(undefined);
  const first = useGetProjectsPageQuery({ page: 1, limit: 3, search: "" });

  // localStorage only exists in the browser, so we read it after the first render.
  useEffect(() => setLastId(readLastProjectId()), []);

  const target = lastId ?? first.data?.items[0]?.id;

  useEffect(() => {
    if (lastId !== undefined && target) router.replace(`/kanban/${target}`);
  }, [lastId, target, router]);

  if (first.isError) {
    return (
      <div className="p-section">
        <LoadError message={errorMessage(first.error)} onRetry={first.refetch} />
      </div>
    );
  }

  if (first.isSuccess && lastId === null && first.data.items.length === 0) {
    return (
      <div className="p-section flex flex-col gap-gutter-md items-start">
        <p className="font-body text-body-md text-light-on-surface-variant">Aucun projet : créez-en un pour ouvrir son tableau.</p>
        <Link href="/projets/gestion" className="font-label text-label-lg text-light-primary hover:underline">
          Créer un projet
        </Link>
      </div>
    );
  }

  return (
    <div className="p-section flex flex-col gap-gutter-md" aria-busy="true">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
