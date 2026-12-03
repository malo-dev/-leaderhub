"use client";

import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { store } from "./store";

// In development, saving a file of the store makes Next.js reload this module
// and build a NEW store while the pages stay on screen ("hot reload"). The
// counter below grows at each reload; used as `key`, it makes React rebuild
// everything under the Provider so the pages subscribe to the new store.
// In production the module is loaded once, so the key never changes.
const counter = globalThis as { __cadenceStoreVersion?: number };
const storeVersion = (counter.__cadenceStoreVersion = (counter.__cadenceStoreVersion ?? 0) + 1);

/** Makes the Redux store available to every page (used once, in app/layout.tsx). */
export function StoreProvider({ children }: { children: ReactNode }) {
  return (
    <Provider store={store} key={storeVersion}>
      {children}
    </Provider>
  );
}
