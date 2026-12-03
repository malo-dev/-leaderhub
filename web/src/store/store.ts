// THE REDUX STORE — one object that holds the whole state of the application:
//   state.api : everything fetched from the Bun API (managed by RTK Query)
//   state.ui  : small interface state (last board opened, expired session)

import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { useDispatch, useSelector } from "react-redux";
import { api } from "./api";
import { uiReducer } from "./uiSlice";

export const store = configureStore({
  reducer: {
    [api.reducerPath]: api.reducer,
    ui: uiReducer,
  },
  // The RTK Query middleware runs the requests, the cache and the tags.
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware),
});

// Reloads stale data when the tab gets the focus back or the network returns.
setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

// Typed versions of the two react-redux hooks, to use everywhere.
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
