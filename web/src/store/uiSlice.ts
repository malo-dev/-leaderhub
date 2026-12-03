// UI STATE — the small things that are not server data.

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

const LAST_PROJECT_KEY = "cadence.lastProjectId";

type UiState = {
  /** The last Kanban board opened (used by the "Tableau Kanban" link). */
  lastProjectId: number | null;
  /** Set when the API answers 401 in the middle of a visit. */
  sessionExpired: boolean;
};

const initialState: UiState = { lastProjectId: null, sessionExpired: false };

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    lastProjectOpened(state, action: PayloadAction<number | null>) {
      state.lastProjectId = action.payload;
    },
    sessionExpired(state) {
      state.sessionExpired = true;
    },
    sessionStarted(state) {
      state.sessionExpired = false;
    },
  },
});

export const { lastProjectOpened, sessionExpired, sessionStarted } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;

// The last board survives a page reload thanks to localStorage.
export function readLastProjectId() {
  if (typeof window === "undefined") return null;
  const id = Number(window.localStorage.getItem(LAST_PROJECT_KEY));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function saveLastProjectId(id: number | null) {
  if (typeof window === "undefined") return;
  if (id === null) window.localStorage.removeItem(LAST_PROJECT_KEY);
  else window.localStorage.setItem(LAST_PROJECT_KEY, String(id));
}
