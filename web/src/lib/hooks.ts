"use client";

import { useEffect, useState } from "react";

/**
 * Returns `value` only after it stopped changing for `delay` ms.
 * Used by the search fields: one request when the user pauses, not one per key.
 */
export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
