import { Suspense } from "react";
import { SessionWorkspace } from "../../components/session-workspace";
import { ContractStudio } from "../../components/contract-studio";
import { ApiState } from "../../components/api-state";
import "../../workspace.css";
export const metadata = {title: "Contract Studio", robots: {index: false, follow: false}};
export default function Page() {return <SessionWorkspace locale="nl"><Suspense fallback={<ApiState />}><ContractStudio locale="nl" /></Suspense></SessionWorkspace>;}
