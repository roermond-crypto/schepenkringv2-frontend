"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { Authenticator, useSession } from "./session-workspace";
import { LoadingRows } from "./workspace-loading";

type Result<T> = Awaited<ReturnType<typeof api<T>>>;
type State<T> = { path: string; revision: number; result?: Result<T>; error?: unknown };

export function useApi<T>(path: string | null) {
  const { revision } = useSession();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State<T>>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setState({ path, revision, result });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ path, revision, error });
    });
    return () => controller.abort();
  }, [path, attempt, revision]);
  const active = path === state?.path && revision === state.revision ? state : undefined;
  return { ...active, reload: () => { setState(undefined); setAttempt((value) => value + 1); } };
}

export function ApiState({ error, retry, children }: { error?: unknown; retry?: () => void; children?: ReactNode }) {
  if (error instanceof ApiError && error.code === "MFA_REQUIRED") return <Authenticator />;
  if (error) return <div><p role="alert">{errorMessage(error)}</p>
    {retry && <button type="button" onClick={retry}>Try again</button>}
  </div>;
  return children ?? <LoadingRows />;
}
