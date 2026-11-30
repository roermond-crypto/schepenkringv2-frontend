import { Suspense } from "react";
import { VideoStudio } from "../../../components/video-studio";
export default function Page() { return <Suspense fallback={<p role="status">Loading video studio…</p>}><VideoStudio locale="en" /></Suspense>; }
