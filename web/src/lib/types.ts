// The shapes the API sends back (same names as in the backend modules).

export type Role = "Admin" | "Chef de projet" | "Contributeur" | "Client";
export type ProjectStatus = "Dans les temps" | "En revue" | "Planifié";
export type ColumnKey = "todo" | "doing" | "done";
export type Tag = "Design" | "Produit" | "Tech";

export type User = {
  id: number;
  name: string;
  email: string;
  initials: string;
  role: string;
  status: string;
  isOwner: boolean;
  preferences: { weeklyDigest: boolean; openLastKanban: boolean };
};

export type Person = { id: number; name: string; initials: string };

export type Project = {
  id: number;
  name: string;
  code: string;
  description: string;
  status: string;
  dueDate: string | null;
  tasksTotal: number;
  tasksDone: number;
  members: Person[];
};

export type ProjectDetail = Project & { columns: Record<ColumnKey, number> };

export type Task = {
  id: number;
  projectId: number;
  projectName: string;
  key: string;
  title: string;
  description: string;
  column: ColumnKey;
  tag: string;
  inReview: boolean;
  dueDate: string | null;
  assignee: Person | null;
};

export type Stats = { activeProjects: number; tasksInProgress: number; dueThisWeek: number };

/** Lists with page numbers (projects, members). */
export type Paginated<T> = { items: T[]; total: number; page: number; limit: number; pages: number };

/** Lists with a cursor (the cards of a Kanban column). */
export type TaskSlice = { items: Task[]; total: number; nextCursor: string | null };

/** What the API answers when something goes wrong. */
export type ApiError = { status: number | string; data?: { error?: string; details?: Record<string, string> } };

export const ROLES: Role[] = ["Contributeur", "Chef de projet", "Admin", "Client"];
export const PROJECT_STATUSES: ProjectStatus[] = ["Dans les temps", "En revue", "Planifié"];
export const TAGS: Tag[] = ["Design", "Produit", "Tech"];
export const COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "todo", label: "À faire" },
  { key: "doing", label: "En cours" },
  { key: "done", label: "Terminé" },
];

/** Clients can look, the other roles can change things. */
export function canEdit(user: User | undefined) {
  return !!user && user.role !== "Client";
}
