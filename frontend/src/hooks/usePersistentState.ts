import { useCallback, useState } from 'react';

function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage can be blocked (private mode, strict settings)
  }
}

/** Like useState for a string, but remembered in localStorage. Storage failures are ignored. */
export function usePersistentState(key: string, fallback: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => readStored(key) ?? fallback);

  const update = useCallback(
    (next: string) => {
      setValue(next);
      try {
        localStorage.setItem(key, next);
      } catch {
        // Not remembering is fine; the value still works for this session.
      }
    },
    [key],
  );

  return [value, update];
}
