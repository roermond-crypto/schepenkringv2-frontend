"use client";

import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError, errorMessage } from "../api-client";
import { useSession } from "./session-workspace";
import { MfaRedirect } from "./mfa-redirect";
import { LoadingRows } from "./workspace-loading";
import { dashboardRefreshEvent, trackDashboardRequest } from "./dashboard-refresh";
import { useLocale } from "./locale-context";
import { translate } from "../i18n";

type Result<T> = Awaited<ReturnType<typeof api<T>>>;
type State<T> = { path: string; revision: number; result?: Result<T>; error?: unknown };

export function useApi<T>(path: string | null) {
  const { revision } = useSession();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State<T>>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const finish = trackDashboardRequest();
    api<T>(path, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setState({ path, revision, result });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ path, revision, error });
    }).finally(finish);
    return () => { controller.abort(); finish(); };
  }, [path, attempt, revision]);
  useEffect(() => {
    if (!path) return;
    const refresh = () => { setState(undefined); setAttempt(value => value + 1); };
    window.addEventListener(dashboardRefreshEvent, refresh);
    return () => window.removeEventListener(dashboardRefreshEvent, refresh);
  }, [path]);
  const active = path === state?.path && revision === state.revision ? state : undefined;
  return { ...active, refresh: () => setAttempt(value => value + 1), reload: () => { setState(undefined); setAttempt((value) => value + 1); } };
}

export function ApiState({ error, retry, children }: { error?: unknown; retry?: () => void; children?: ReactNode }) {
  const locale = useLocale();
  if (error instanceof ApiError && error.code === "MFA_REQUIRED") return <MfaRedirect />;
  if (error) return <div><p role="alert">{errorMessage(error)}</p>
    {retry && <button type="button" onClick={retry}>{translate(locale, {nl: "Opnieuw proberen", en: "Try again", de: "Erneut versuchen"})}</button>}
  </div>;
  return children ?? <LoadingRows />;
}
