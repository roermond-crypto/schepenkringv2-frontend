export const videoLocales = ["nl", "de", "fr", "en"] as const;
export type VideoLocale = typeof videoLocales[number];
export const videoLanguages = {nl: "Nederlands", de: "Deutsch", fr: "Français", en: "English"};
export type VideoScene = {id: string; asset_id: string; effect: "static" | "zoom_in" | "fade"; duration_ms: number; texts: Record<VideoLocale, string>; locks: string[]; stale_locales: VideoLocale[]};
export type VideoArtifact = {id: string; kind: string; locale: VideoLocale; aspect: string; status: string; quality_json: {passed?: boolean; narrated?: boolean} | null; timeline_json?: {duration_ms: number}};
export type VideoProject = {id: string; listing_id: string; version: number; published_revision_id: string | null; current_revision: {id: string; number: number; source_revision_id: string; scenes_json: VideoScene[]}; history: {id: string; number: number; created_at: string}[]; artifacts: VideoArtifact[]; operations: {id: string; kind: string; locale: string | null; status: string; error_code: string | null}[]; costs: {budget_usd_minor: number; estimated_spend_usd_minor: number; reserved_usd_minor: number}};

// New scene IDs must satisfy the existing backend's ULID validator.
export function sceneId() {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  let time = Date.now();
  let prefix = "";
  for (let i = 0; i < 10; i++) { prefix = alphabet[time % 32] + prefix; time = Math.floor(time / 32); }
  return prefix + Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => alphabet[byte % 32]).join("");
}
export function sceneLocks(scene: VideoScene) { return ["position", "asset_id", "effect", "duration_ms", ...videoLocales.map(locale => "texts." + locale)]; }
export function validateVideo(scenes: VideoScene[]) {
  return scenes.length >= 1 && scenes.length <= 18 && scenes.reduce((sum, scene) => sum + scene.duration_ms, 0) <= 180000
    && scenes.every(scene => Number.isInteger(scene.duration_ms) && scene.duration_ms >= 1000 && scene.duration_ms <= 20000
      && videoLocales.every(locale => scene.texts[locale].length > 0 && scene.texts[locale].length <= 240 && !/[<>]|https?:|-->/iu.test(scene.texts[locale])));
}
export function publishableArtifacts(project: VideoProject) {
  const finals = project.artifacts.filter(artifact => artifact.kind === "final");
  return videoLocales.every(locale => ["16:9", "9:16", "1:1"].every(aspect => finals.some(artifact => artifact.locale === locale && artifact.aspect === aspect && artifact.status === "ready" && artifact.quality_json?.passed && artifact.quality_json?.narrated))) && finals.length === 12;
}
