import {Suspense} from "react";
import {SessionWorkspace} from "../../components/session-workspace";
import {FinanceWorkspace} from "../../components/finance-workspace";
import {ApiState} from "../../components/api-state";
import "../../workspace.css";
export const metadata = {title: "Financiën | NauticSecure", robots: {index: false, follow: false}};
export default function Page() {return <SessionWorkspace locale="nl"><Suspense fallback={<ApiState />}><FinanceWorkspace locale="nl" /></Suspense></SessionWorkspace>;}
