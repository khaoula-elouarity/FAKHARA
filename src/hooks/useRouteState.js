import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const STORAGE_PREFIX = "fakhara-view-state:";

function readState(storageKey, fallback) {
  try {
    const raw = sessionStorage.getItem(storageKey);

    if (raw === null) {
      return fallback;
    }

    const parsed = JSON.parse(raw);

    if (
      fallback !== null &&
      typeof fallback === "object" &&
      !Array.isArray(fallback) &&
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed)
    ) {
      return { ...fallback, ...parsed };
    }

    return parsed;
  } catch {
    return fallback;
  }
}

function writeState(storageKey, state) {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Persisting view state is a progressive enhancement. If storage is
    // unavailable the page still works, it just starts from its defaults.
  }
}

/**
 * Keeps a piece of page state attached to a specific browser history entry.
 *
 * React Router gives every entry a stable `location.key` that survives
 * Back/Forward navigation. Storing the state under that key means returning to
 * the page through the Back button restores the exact view (filters, search
 * query, sorting, etc.) while a brand new visit starts from the defaults.
 */
export function useRouteState(name, initialState) {
  const location = useLocation();
  const routeKey =
    location.key || `${location.pathname}${location.search}${location.hash}`;
  const storageKey = `${STORAGE_PREFIX}${name}:${routeKey}`;
  const initialStateRef = useRef(initialState);
  const [record, setRecord] = useState(() => ({
    key: storageKey,
    value: readState(storageKey, initialState),
  }));

  useEffect(() => {
    if (record.key === storageKey) {
      return;
    }

    setRecord({
      key: storageKey,
      value: readState(storageKey, initialStateRef.current),
    });
  }, [record.key, storageKey]);

  useEffect(() => {
    if (record.key !== storageKey) {
      return;
    }

    writeState(storageKey, record.value);
  }, [record, storageKey]);

  const setState = useCallback(
    (next) => {
      setRecord((current) => {
        const currentValue =
          current.key === storageKey
            ? current.value
            : readState(storageKey, initialStateRef.current);

        return {
          key: storageKey,
          value:
            typeof next === "function" ? next(currentValue) : next,
        };
      });
    },
    [storageKey]
  );

  const state =
    record.key === storageKey
      ? record.value
      : readState(storageKey, initialState);

  return [state, setState];
}
