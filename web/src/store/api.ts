// API LAYER — every call to the Bun API goes through this file (RTK Query).
//
// RTK Query gives us, for each endpoint, a React hook that handles loading,
// errors and caching. "Tags" link lists to the changes that make them stale:
// a mutation that `invalidatesTags: ["Members"]` makes every list that
// `providesTags: ["Members"]` reload by itself.

import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import type {
  ColumnKey,
  Paginated,
  Project,
  ProjectDetail,
  Stats,
  Task,
  TaskSlice,
  User,
} from "@/lib/types";
import { sessionExpired, sessionStarted } from "./uiSlice";

const rawBaseQuery = fetchBaseQuery({
  // On your machine: the address of the API (web/.env.local).
  // Online the variable is not set: requests go to the web site's own address
  // and Next.js passes them on to the API (see "rewrites" in next.config.ts).
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
  // Sends the session cookie with every request (the API is on another port).
  credentials: "include",
});

// When the session ends during a visit, any request answers 401:
// we note it once here and the app shell sends the user to the login page.
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result.error?.status === 401 && api.endpoint !== "login" && api.endpoint !== "getMe") {
    api.dispatch(sessionExpired());
  }

  return result;
};

export type ProjectInput = {
  name: string;
  code: string;
  description: string;
  status: string;
  dueDate: string;
};

/** The fields of a card that can be edited; only those sent are changed. */
export type TaskChanges = {
  title?: string;
  description?: string;
  tag?: string;
  dueDate?: string;
  assigneeId?: number | null;
  inReview?: boolean;
};

type PageArgs = { page: number; limit: number; search: string };
type ColumnArgs = { projectId: number; column: ColumnKey };

const listUrl = (path: string, { page, limit, search }: PageArgs) =>
  `${path}?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`;

const columnTag = ({ projectId, column }: ColumnArgs) =>
  ({ type: "Tasks", id: `${projectId}:${column}` }) as const;

export const api = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: ["Me", "Stats", "Projects", "Project", "Tasks", "MyTasks", "Members"],
  endpoints: (build) => ({
    // ---------------------------------------------------------------- session
    getMe: build.query<User, void>({
      query: () => "/api/auth/me",
      transformResponse: (response: { user: User }) => response.user,
      providesTags: ["Me"],
    }),

    login: build.mutation<User, { email: string; password: string }>({
      query: (body) => ({ url: "/api/auth/login", method: "POST", body }),
      transformResponse: (response: { user: User }) => response.user,
      // The answer already contains the user: we put it in the cache directly
      // instead of asking /api/auth/me again.
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(sessionStarted());
          dispatch(api.util.upsertQueryData("getMe", undefined, data));
        } catch {
          // The login form shows the error.
        }
      },
    }),

    logout: build.mutation<void, void>({
      query: () => ({ url: "/api/auth/logout", method: "POST" }),
    }),

    // -------------------------------------------------------------- dashboard
    getStats: build.query<Stats, void>({
      query: () => "/api/dashboard/stats",
      providesTags: ["Stats"],
    }),

    // --------------------------------------------------------------- projects
    // Infinite list (dashboard): pages are loaded one after the other while
    // the user scrolls, and RTK Query keeps them together in `data.pages`.
    getProjectsInfinite: build.infiniteQuery<Paginated<Project>, { search: string }, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
      },
      query: ({ queryArg, pageParam }) =>
        listUrl("/api/projects", { page: pageParam, limit: 20, search: queryArg.search }),
      providesTags: ["Projects"],
    }),

    // Classic list, one page at a time ("Gestion des projets", sidebar).
    getProjectsPage: build.query<Paginated<Project>, PageArgs>({
      query: (args) => listUrl("/api/projects", args),
      providesTags: ["Projects"],
    }),

    getProject: build.query<ProjectDetail, number>({
      query: (id) => `/api/projects/${id}`,
      transformResponse: (response: { project: ProjectDetail }) => response.project,
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
    }),

    createProject: build.mutation<ProjectDetail, ProjectInput>({
      query: (body) => ({ url: "/api/projects", method: "POST", body }),
      transformResponse: (response: { project: ProjectDetail }) => response.project,
      invalidatesTags: ["Projects", "Stats"],
    }),

    updateProject: build.mutation<ProjectDetail, { id: number } & Partial<ProjectInput>>({
      query: ({ id, ...body }) => ({ url: `/api/projects/${id}`, method: "PATCH", body }),
      transformResponse: (response: { project: ProjectDetail }) => response.project,
      invalidatesTags: (_result, _error, { id }) => ["Projects", { type: "Project", id }],
    }),

    deleteProject: build.mutation<void, number>({
      query: (id) => ({ url: `/api/projects/${id}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, id) => ["Projects", "Stats", { type: "Project", id }],
    }),

    // ------------------------------------------------------------------ tasks
    // One Kanban column. Here the "page parameter" is a cursor given by the
    // API (`nextCursor`), not a page number: cards move too often for numbers.
    getTasks: build.infiniteQuery<TaskSlice, ColumnArgs, string | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
      },
      query: ({ queryArg, pageParam }) =>
        `/api/projects/${queryArg.projectId}/tasks?column=${queryArg.column}&limit=20` +
        (pageParam ? `&after=${encodeURIComponent(pageParam)}` : ""),
      providesTags: (_result, _error, args) => [columnTag(args)],
    }),

    createTask: build.mutation<
      Task,
      { projectId: number; title: string; column: ColumnKey; tag: string }
    >({
      query: ({ projectId, ...body }) => ({
        url: `/api/projects/${projectId}/tasks`,
        method: "POST",
        body,
      }),
      transformResponse: (response: { task: Task }) => response.task,
      invalidatesTags: (_result, _error, { projectId, column }) => [
        columnTag({ projectId, column }),
        { type: "Project", id: projectId },
        "Projects",
        "Stats",
        "MyTasks",
      ],
    }),

    // Edits a card in place (title, description, pôle, date, assignee, review).
    updateTask: build.mutation<Task, { task: Task; changes: TaskChanges }>({
      query: ({ task, changes }) => ({ url: `/api/tasks/${task.id}`, method: "PATCH", body: changes }),
      transformResponse: (response: { task: Task }) => response.task,
      invalidatesTags: (_result, _error, { task }) => [
        columnTag({ projectId: task.projectId, column: task.column }),
        "Stats",
        "MyTasks",
      ],
    }),

    // "Mes tâches": the cards assigned to the logged-in user, in every project.
    getMyTasks: build.query<Paginated<Task>, { page: number; limit: number; done: boolean }>({
      query: ({ page, limit, done }) => `/api/tasks/mine?page=${page}&limit=${limit}${done ? "&done=1" : ""}`,
      providesTags: ["MyTasks"],
    }),

    // OPTIMISTIC UPDATE: the card leaves its column on screen immediately,
    // without waiting for the server. If the server refuses, `undo()` puts it
    // back. This is what makes the board feel instant.
    moveTask: build.mutation<Task, { task: Task; to: ColumnKey }>({
      query: ({ task, to }) => ({ url: `/api/tasks/${task.id}`, method: "PATCH", body: { column: to } }),
      transformResponse: (response: { task: Task }) => response.task,
      async onQueryStarted({ task }, { dispatch, queryFulfilled }) {
        const patch = dispatch(removeFromColumn(task));
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_result, _error, { task, to }) => [
        columnTag({ projectId: task.projectId, column: to }),
        { type: "Project", id: task.projectId },
        "Projects",
        "Stats",
        "MyTasks",
      ],
    }),

    deleteTask: build.mutation<void, Task>({
      query: (task) => ({ url: `/api/tasks/${task.id}`, method: "DELETE" }),
      async onQueryStarted(task, { dispatch, queryFulfilled }) {
        const patch = dispatch(removeFromColumn(task));
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: (_result, _error, task) => [
        { type: "Project", id: task.projectId },
        "Projects",
        "Stats",
        "MyTasks",
      ],
    }),

    // ---------------------------------------------------------------- members
    getMembers: build.query<Paginated<User>, PageArgs>({
      query: (args) => listUrl("/api/members", args),
      providesTags: ["Members"],
    }),

    inviteMember: build.mutation<User, { name: string; email: string; role: string; password?: string }>({
      query: (body) => ({ url: "/api/members", method: "POST", body }),
      transformResponse: (response: { member: User }) => response.member,
      invalidatesTags: ["Members"],
    }),

    updateMemberRole: build.mutation<User, { id: number; role: string }>({
      query: ({ id, role }) => ({ url: `/api/members/${id}`, method: "PATCH", body: { role } }),
      transformResponse: (response: { member: User }) => response.member,
      invalidatesTags: ["Members"],
    }),

    removeMember: build.mutation<void, number>({
      query: (id) => ({ url: `/api/members/${id}`, method: "DELETE" }),
      invalidatesTags: ["Members", "Projects"],
    }),

    // ---------------------------------------------------------------- account
    updateProfile: build.mutation<User, { name: string; email: string }>({
      query: (body) => ({ url: "/api/account/profile", method: "PATCH", body }),
      transformResponse: (response: { user: User }) => response.user,
      invalidatesTags: ["Me", "Members", "Projects"],
    }),

    changePassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: "/api/account/password", method: "PATCH", body }),
    }),

    // Optimistic too: the checkbox answers at once, and goes back on failure.
    updatePreferences: build.mutation<User, Partial<User["preferences"]>>({
      query: (body) => ({ url: "/api/account/preferences", method: "PATCH", body }),
      transformResponse: (response: { user: User }) => response.user,
      async onQueryStarted(changes, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          api.util.updateQueryData("getMe", undefined, (me) => {
            Object.assign(me.preferences, changes);
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
  }),
});

/** Takes a card out of the cached column it is shown in. */
function removeFromColumn(task: Task) {
  return api.util.updateQueryData(
    "getTasks",
    { projectId: task.projectId, column: task.column },
    (cache) => {
      for (const slice of cache.pages) {
        const index = slice.items.findIndex((item) => item.id === task.id);
        if (index !== -1) slice.items.splice(index, 1);
        slice.total = Math.max(0, slice.total - 1);
      }
    },
  );
}

export const {
  useGetMeQuery,
  useLoginMutation,
  useLogoutMutation,
  useGetStatsQuery,
  useGetProjectsInfiniteInfiniteQuery,
  useGetProjectsPageQuery,
  useGetProjectQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useGetTasksInfiniteQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useGetMyTasksQuery,
  useChangePasswordMutation,
  useMoveTaskMutation,
  useDeleteTaskMutation,
  useGetMembersQuery,
  useInviteMemberMutation,
  useUpdateMemberRoleMutation,
  useRemoveMemberMutation,
  useUpdateProfileMutation,
  useUpdatePreferencesMutation,
} = api;
