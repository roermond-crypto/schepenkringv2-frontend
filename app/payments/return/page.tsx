import {Suspense} from "react";
import {SessionWorkspace} from "../../components/session-workspace";
import {PaymentReturn} from "../../components/payment-return";
import {ApiState} from "../../components/api-state";
import "../../workspace.css";
export const metadata = {title: "Betaalstatus | NauticSecure", robots: {index: false, follow: false}};
export default function Page() {return <SessionWorkspace locale="nl"><Suspense fallback={<ApiState />}><PaymentReturn /></Suspense></SessionWorkspace>;}
