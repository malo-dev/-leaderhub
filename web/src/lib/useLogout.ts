"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { api, useLogoutMutation } from "@/store/api";
import { useAppDispatch } from "@/store/store";

/** Closes the session on the server, empties the cache, goes to the login page. */
export function useLogout() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [sendLogout, { isLoading }] = useLogoutMutation();

  const logout = useCallback(async () => {
    try {
      await sendLogout().unwrap();
    } catch {
      // Even if the API is unreachable we leave the private screens.
    }
    router.replace("/connexion");
    // Nothing of the previous user must stay in memory.
    dispatch(api.util.resetApiState());
  }, [dispatch, router, sendLogout]);

  return { logout, loggingOut: isLoading };
}
