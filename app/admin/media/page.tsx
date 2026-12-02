import type { Metadata } from "next";
import { MediaStudio } from "../../components/cms-media-studio";
import { SessionWorkspace } from "../../components/session-workspace";
import "../../workspace.css";
import "../../cms.css";

export const metadata: Metadata = {title: "Media Studio | Schepenkring", robots: {index: false, follow: false}};

export default function MediaPage() {
  return <SessionWorkspace locale="nl"><MediaStudio /></SessionWorkspace>;
}
