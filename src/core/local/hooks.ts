import { useStore } from "@nanostores/react";
import { useCallback, useEffect, useState } from "react";
import { libraryRevision } from "./store";

export type LocalState<T> = {
  data?: T;
  fetching: boolean;
  error?: Error;
};

export function useLocalData<T>(
  loader: () => Promise<T>,
  deps: unknown[],
  pause = false,
): LocalState<T> {
  const revision = useStore(libraryRevision);
  const [state, setState] = useState<LocalState<T>>({ fetching: !pause });

  const load = useCallback(async () => {
    if (pause) {
      setState({ fetching: false });
      return;
    }
    setState((current) => ({
      ...current,
      fetching: current.data === undefined,
      error: undefined,
    }));
    try {
      const data = await loader();
      setState({ data, fetching: false });
    } catch (error) {
      setState({
        fetching: false,
        error: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }, [pause, revision, ...deps]);

  useEffect(() => {
    void load();
  }, [load]);

  return state;
}
