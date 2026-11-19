import type { Metadata } from "next";
import { ContentManager } from "../../components/cms-content-manager";
import { SessionWorkspace } from "../../components/session-workspace";
import "../../workspace.css";
import "../../cms.css";

export const metadata: Metadata = {title: "Inhoud beheren | NauticSecure", robots: {index: false, follow: false}};

export default function ContentPage() {
  return <SessionWorkspace locale="nl"><ContentManager /></SessionWorkspace>;
}
