"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Film, Save, Upload, Sparkles, Clock3, LockKeyhole, LockKeyholeOpen, Copy, Trash2, ChevronDown, GripVertical, Plus, ImageIcon, RefreshCw, ShieldCheck } from "lucide-react";
import { api, errorMessage, mutation } from "../api-client";
import { mediaPath } from "../cms";
import { publishableArtifacts, sceneId, sceneLocks, validateVideo, videoLanguages, videoLocales, type VideoLocale, type VideoProject, type VideoScene } from "../video-studio";
import { ApiState, useApi } from "./api-state";
import { useSession } from "./session-workspace";
import { useUnsavedChanges } from "./unsaved-changes";
import { VideoDirector } from "./video-director";
import "../video-studio.css";
import { statusLabel } from "../i18n-terms";
import type { Locale } from "../i18n";

type Listing = {id: string; title: string; slug: string; active_revision_id: string | null};
type Photo = {asset_id: string; url: string; usage?: string};

export function VideoStudio({locale}: {locale: Locale}) {
  const {account, scopeQuery, revision} = useSession();
  const nl = locale === "nl";
  const t = (en: string, dutch: string, german: string) => nl ? dutch : locale === "de" ? german : en;
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get("listing") ?? "";
  const projectId = params.get("project") ?? "";
  const allowed = account.capabilities.includes("yachts.view");
  const editable = account.capabilities.includes("yachts.update");
  const publisher = account.capabilities.includes("yachts.publish");
  const query = new URLSearchParams(scopeQuery); query.set("status", "published");
  const listings = useApi<Listing[]>(allowed ? "/listings?" + query : null);
  const [project, setProject] = useState<VideoProject>();
  const [scenes, setScenes] = useState<VideoScene[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [language, setLanguage] = useState<VideoLocale>(locale);
  const [aspect, setAspect] = useState("16:9");
  const [expanded, setExpanded] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [history, setHistory] = useState(false);
  const [queued, setQueued] = useState(false);
  const [renderKind, setRenderKind] = useState("preview");
  const [selectedArtifact, setSelectedArtifact] = useState("");
  const [loadedArtifact, setLoadedArtifact] = useState("");
  const [previewScene, setPreviewScene] = useState<string>();
  const [showSubtitles, setShowSubtitles] = useState(true);
  const dragging = useRef<string | null>(null);
  const lock = useRef(false);
  useUnsavedChanges(dirty, nl);
  const apply = (data: VideoProject) => { setProject(data); setScenes(structuredClone(data.current_revision.scenes_json)); setDirty(false); setReviewed([]); setLoadedArtifact(""); setSelectedArtifact(""); setPreviewScene(undefined); };

  useEffect(() => {
    setProject(undefined); setPhotos([]); setScenes([]); setDirty(false); setError(""); setQueued(false); setReviewed([]);
    if (!projectId || !allowed) return;
    const controller = new AbortController();
    api<VideoProject>("/video-projects/" + encodeURIComponent(projectId), {signal: controller.signal}).then(({data}) => { if (!controller.signal.aborted) {apply(data); setExpanded(data.current_revision.scenes_json[0]?.id);} }).catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure)); });
    return () => controller.abort();
  }, [projectId, allowed, revision, scopeQuery]);

  useEffect(() => {
    if (!project) return;
    const controller = new AbortController();
    api<{images: Photo[]}>(`/listings/${project.listing_id}/preview?revision_id=${project.current_revision.source_revision_id}`, {signal: controller.signal})
      .then(({data}) => {if (!controller.signal.aborted) setPhotos(data.images);}).catch(failure => {if (!controller.signal.aborted) setError(errorMessage(failure));});
    return () => controller.abort();
  }, [project?.listing_id, project?.current_revision.source_revision_id]);

  useEffect(() => {
    if (!projectId || !queued) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      api<VideoProject>("/video-projects/" + projectId, {signal: controller.signal}).then(({data}) => {
        if (controller.signal.aborted) return;
        setProject(data);
        const failed = data.artifacts.some(item => item.kind === renderKind && item.status === "failed");
        const ready = renderKind === "final" ? data.artifacts.filter(item => item.kind === "final" && item.status === "ready").length === 12 : data.artifacts.some(item => item.kind === "preview" && item.locale === language && item.aspect === aspect && item.status === "ready");
        if (failed || ready) {
          setQueued(false);
          setNotice(failed ? "" : renderKind === "final" ? t("Final videos ready for review.", "Definitieve video’s gereed voor controle.", "Endgültige Videos bereit zur Prüfung.") : t("Preview ready", "Voorbeeld gereed", "Vorschau bereit"));
          if (failed) setError(t("Render failed", "Render mislukt", "Rendern fehlgeschlagen"));
        }
      }).catch(failure => {if (!controller.signal.aborted) {setError(errorMessage(failure)); setQueued(false);}});
    }, 4000);
    return () => {window.clearInterval(timer); controller.abort();};
  }, [projectId, queued, language, aspect, renderKind]);

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {await action();} catch (failure) {setError(errorMessage(failure));} finally {lock.current = false; setBusy(false);}
  }
  async function command(action: string, body: unknown) {
    if (!project) return;
    const {data} = await mutation<VideoProject>(`/video-projects/${project.id}/${action}`, "POST", body, project.version);
    apply(data);
  }
  function change(id: string, values: Partial<VideoScene>, fields: string[] = []) {
    setScenes(rows => rows.map(scene => scene.id === id ? {...scene, ...values, locks: [...new Set([...(values.locks ?? scene.locks), ...fields])]} : scene)); setDirty(true);
  }
  function move(id: string, target: number) {
    setScenes(rows => {const next = [...rows]; const from = next.findIndex(scene => scene.id === id); if (from < 0 || target < 0 || target >= next.length) return rows; const [scene] = next.splice(from, 1); next.splice(target, 0, scene); return next.map(row => ({...row, locks: [...new Set([...row.locks, "position"])]}));}); setDirty(true);
  }
  const total = scenes.reduce((sum, scene) => sum + scene.duration_ms, 0);
  const valid = validateVideo(scenes);
  const artifact = project?.artifacts.find(item => item.id === selectedArtifact && item.status === "ready") ?? project?.artifacts.find(item => item.status === "ready" && item.locale === language && item.aspect === aspect && item.kind === "preview") ?? project?.artifacts.find(item => item.status === "ready" && item.locale === language && item.aspect === aspect && item.kind === "final");
  const download = (id: string, format = "mp4") => `/api/v1/video-projects/${project?.id}/artifacts/${id}/download?format=${format}`;
  const finalArtifacts = project?.artifacts.filter(item => item.kind === "final") ?? [];
  const canPublish = project && !dirty && publishableArtifacts(project) && !scenes.some(scene => scene.stale_locales.length) && finalArtifacts.every(item => reviewed.includes(item.id)) && reason.trim().length >= 10;
  const photo = (id: string) => mediaPath(photos.find(image => image.asset_id === id)?.url);
  const storyboard = scenes.find(scene => scene.id === previewScene) ?? scenes[0];
  if (!allowed) return <p role="alert">{t("You do not have access to Video Studio in this context.", "Je hebt geen toegang tot de videostudio in deze context.", "Sie haben in diesem Kontext keinen Zugriff auf das Videostudio.")}</p>;

  return <div className="vs-studio">
    <header className="vs-heading"><div className="vs-heading-title"><Film size={34}/><div><h1>AI Video Studio</h1><p>{listings.result?.data.find(item => item.id === project?.listing_id)?.title ?? t("From yacht listing to a compelling story", "Van jachtadvertentie naar een overtuigend verhaal", "Vom Yachtinserat zur überzeugenden Geschichte")}</p></div></div><div className="vs-actions">
      <button disabled={!project || !editable || busy || !dirty || !valid || queued} onClick={() => void run(async () => {const {data} = await mutation<VideoProject>(`/video-projects/${project!.id}`, "PATCH", {scenes, source_locale: "nl"}, project!.version); apply(data); setNotice(t("Draft saved. Manual changes are protected.", "Concept opgeslagen. Handmatige wijzigingen zijn beschermd.", "Entwurf gespeichert. Manuelle Änderungen sind geschützt."));})}><Save size={17}/>{t("Save draft", "Concept opslaan", "Entwurf speichern")}</button>
      <button className="vs-primary" disabled={!project || !publisher || busy || dirty} onClick={() => document.getElementById("vs-publication")?.scrollIntoView({behavior: "smooth"})}><Upload size={17}/>{t("Publish video", "Video publiceren", "Video veröffentlichen")}</button>
    </div></header>
    <section className="vs-source"><label>{t("Published yacht listing", "Gepubliceerde jachtadvertentie", "Veröffentlichtes Yachtinserat")}<Select value={selected || project?.listing_id || ""} disabled={busy || dirty || queued} onChange={event => router.push(`/${locale}/dashboard/video-studio?listing=${event.target.value}`)}><option value="">{t("Select a yacht", "Selecteer een jacht", "Yacht auswählen")}</option>{listings.result?.data.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</Select></label>
      {!projectId && <button className="vs-primary" disabled={!selected || !editable || busy} onClick={() => void run(async () => {const {data} = await mutation<VideoProject>(`/listings/${selected}/video-project`, "POST", {}); router.replace(`/${locale}/dashboard/video-studio?listing=${selected}&project=${data.id}`);})}><Sparkles size={17}/>{t("Open / create video project", "Videoproject openen / maken", "Videoprojekt öffnen / erstellen")}</button>}
      {project && <span className="vs-muted">{t("Revision", "Revisie", "Revision")} {project.current_revision.number}{dirty ? t(" · Unsaved changes", " · Niet-opgeslagen wijzigingen", " · Ungespeicherte Änderungen") : t(" · Saved", " · Opgeslagen", " · Gespeichert")}</span>}
    </section>
    {listings.error != null && <ApiState error={listings.error} retry={listings.reload}/>}
    {error && <div className="vs-error" role="alert">{error}<button disabled={busy} onClick={() => void run(async () => {if (dirty && !window.confirm(t("Discard unsaved edits and reload?", "Niet-opgeslagen wijzigingen verwijderen en herladen?", "Ungespeicherte Änderungen verwerfen und neu laden?"))) return; if (projectId) apply((await api<VideoProject>("/video-projects/" + projectId)).data); else listings.reload();})}>{t("Reload latest", "Laatste versie laden", "Neueste Version laden")}</button></div>}
    <p className="vs-live" role="status">{busy ? t("Working…", "Bezig…", "Wird bearbeitet…") : notice}</p>
    {!project ? <section className="vs-empty"><Film size={48}/><h2>{projectId ? t("Loading project", "Project laden", "Projekt wird geladen") : t("Every yacht has a story", "Elk jacht heeft een verhaal", "Jede Yacht hat eine Geschichte")}</h2><p>{t("Select an approved, published listing to open its shared multilingual video project.", "Selecteer een goedgekeurde, gepubliceerde advertentie om het meertalige videoproject te openen.", "Wählen Sie ein genehmigtes, veröffentlichtes Inserat, um sein mehrsprachiges Videoprojekt zu öffnen.")}</p></section> : <>
      <div className="vs-overview"><section className="vs-preview" aria-label={t("Video preview", "Videovoorbeeld", "Videovorschau")}>
        {artifact && !dirty && !previewScene ? <video key={artifact.id + String(showSubtitles)} controls preload="none" src={download(artifact.id)} onLoadedData={() => setLoadedArtifact(artifact.id)} onError={() => setError(t("The video could not be loaded. Try rendering it again.", "De video kon niet worden geladen. Probeer opnieuw te renderen.", "Das Video konnte nicht geladen werden. Versuchen Sie, es erneut zu rendern."))} aria-label={`${videoLanguages[language]} ${aspect}`}><track kind="subtitles" src={download(artifact.id, "vtt")} srcLang={artifact.locale} label={videoLanguages[artifact.locale]} default={showSubtitles}/></video> : <div className="vs-storyboard">{storyboard && photo(storyboard.asset_id) ? <img src={photo(storyboard.asset_id)} alt=""/> : <ImageIcon size={56}/>}<div><span>{t("STORYBOARD PREVIEW", "STORYBOARDVOORBEELD", "STORYBOARD-VORSCHAU")}</span><h2>{storyboard?.texts[language]}</h2><p>{t("A storyboard shows your scene content. Render a preview to watch the actual MP4.", "Een storyboard toont de scène-inhoud. Render een voorbeeld om de echte MP4 te bekijken.", "Ein Storyboard zeigt den Szeneninhalt. Rendern Sie eine Vorschau, um das echte MP4 anzusehen.")}</p></div></div>}
        <div className="vs-preview-bar"><span><Clock3 size={15}/>{(total / 1000).toLocaleString(locale)} s · {videoLanguages[language]}</span><Select aria-label={t("Aspect ratio", "Beeldverhouding", "Seitenverhältnis")} value={aspect} onChange={event => {setAspect(event.target.value); setSelectedArtifact("");}}>{["16:9", "9:16", "1:1"].map(value => <option key={value}>{value}</option>)}</Select></div>
      </section><aside className="vs-project"><h2><Film size={22}/>{t("Project", "Project", "Projekt")}</h2><dl><div><dt>{t("Scenes", "Scènes", "Szenen")}</dt><dd>{scenes.length} {t("scenes", "scènes", "Szenen")}</dd></div><div><dt>{t("Languages", "Talen", "Sprachen")}</dt><dd>NL · DE · FR · EN</dd></div><div><dt>{t("Duration", "Duur", "Dauer")}</dt><dd>{total / 1000} s</dd></div><div><dt>{t("Status", "Status", "Status")}</dt><dd><span className="vs-pill">{project.published_revision_id === project.current_revision.id ? t("Published", "Gepubliceerd", "Veröffentlicht") : t("Draft", "Concept", "Entwurf")}</span></dd></div><div><dt>{t("Render status", "Renderstatus", "Renderstatus")}</dt><dd>{queued ? t("Queued / rendering", "In wachtrij / renderen", "In Warteschlange / wird gerendert") : project.artifacts.some(item => item.status === "failed") ? t("Render failed", "Render mislukt", "Rendern fehlgeschlagen") : artifact ? t("Preview ready", "Voorbeeld gereed", "Vorschau bereit") : t("Not rendered", "Niet gerenderd", "Nicht gerendert")}</dd></div></dl><p className="vs-protection"><ShieldCheck size={18}/>{t("Manual edits stay protected during regeneration.", "Handmatige wijzigingen blijven beschermd bij regeneratie.", "Manuelle Änderungen bleiben bei der Neugenerierung geschützt.")}</p></aside></div>
      <div className="vs-languages" role="tablist" aria-label={t("Video language", "Videotaal", "Videosprache")}>{videoLocales.map(code => <button role="tab" aria-selected={language === code} aria-controls="vs-scenes" id={`vs-tab-${code}`} key={code} onClick={() => {setLanguage(code); setSelectedArtifact("");}}><span>{code.toUpperCase()}</span>{videoLanguages[code]}{scenes.some(scene => scene.stale_locales.includes(code)) && <span className="vs-stale" title={t("Translation needs review", "Vertaling moet worden gecontroleerd", "Übersetzung muss geprüft werden")}>!</span>}</button>)}</div>
      <div className="vs-section-heading"><div><h2><Film size={25}/>{t("Scene editor", "Scène-editor", "Szeneneditor")}</h2><p>{t("Shape the story. Your changes are saved as a new revision.", "Bewerk je verhaal. Je wijzigingen worden als nieuwe revisie opgeslagen.", "Gestalten Sie die Geschichte. Ihre Änderungen werden als neue Revision gespeichert.")}</p></div><button disabled={!editable || busy || dirty || queued} onClick={() => void run(() => command("regenerate", {scene_ids: scenes.map(scene => scene.id), locales: [language]}))}><Sparkles size={18}/>{t("Refresh language text", "Taaltekst vernieuwen", "Sprachtext aktualisieren")}</button></div>
      {scenes.some(scene => scene.stale_locales.includes(language)) && <div className="vs-source"><p>{t("Check every scene in this language before confirming the translation.", "Controleer elke scène in deze taal voordat je de vertaling bevestigt.", "Prüfen Sie jede Szene in dieser Sprache, bevor Sie die Übersetzung bestätigen.")}</p><button disabled={!editable || busy || dirty || queued} onClick={() => void run(async () => {const {data} = await mutation<VideoProject>(`/video-projects/${project.id}`, "PATCH", {scenes, source_locale: "nl", confirm_locales: [language]}, project.version); apply(data);})}>{t("Confirm reviewed translation", "Gecontroleerde vertaling bevestigen", "Geprüfte Übersetzung bestätigen")}</button></div>}
      <div className="vs-scene-list" id="vs-scenes" role="tabpanel" aria-labelledby={`vs-tab-${language}`}>
        {scenes.map((scene, index) => <article className={`vs-scene ${expanded === scene.id ? "vs-expanded" : ""}`} key={scene.id} onDragOver={event => event.preventDefault()} onDrop={event => {event.preventDefault(); if (editable && !busy && !queued && dragging.current) move(dragging.current, index); dragging.current = null;}}>
          <div className="vs-scene-summary"><button className="vs-icon vs-grip" aria-label={t("Drag scene", "Sleep scène", "Szene ziehen")} disabled={!editable || busy || queued} draggable={editable && !busy && !queued} onDragStart={() => {dragging.current = scene.id;}} onDragEnd={() => {dragging.current = null;}}><GripVertical size={22}/></button>
            <div className="vs-thumb">{photo(scene.asset_id) ? <img src={photo(scene.asset_id)} alt={t("Listing photograph", "Advertentiefoto", "Inseratsfoto")}/> : <ImageIcon size={25}/>}</div>
            <button className="vs-scene-title" aria-expanded={expanded === scene.id} aria-controls={`scene-${scene.id}`} onClick={() => setExpanded(expanded === scene.id ? undefined : scene.id)}><strong>{String(index + 1).padStart(2, "0")} · {scene.texts[language]}</strong><span><span className="vs-pill"><Clock3 size={13}/>{scene.duration_ms / 1000} s</span><span className="vs-pill">{scene.locks.length ? t("Protected edits", "Beschermde wijzigingen", "Geschützte Änderungen") : t("Editable", "Bewerkbaar", "Bearbeitbar")}</span>{scene.stale_locales.includes(language) && <span className="vs-stale">{t("Review translation", "Controleer vertaling", "Übersetzung prüfen")}</span>}</span></button>
            <button className="vs-icon" disabled={!editable || busy || queued} aria-label={scene.locks.length ? t("Unlock scene", "Scène ontgrendelen", "Szene entsperren") : t("Lock scene", "Scène vergrendelen", "Szene sperren")} onClick={() => change(scene.id, {locks: scene.locks.length ? [] : sceneLocks(scene)})}>{scene.locks.length ? <LockKeyhole size={18}/> : <LockKeyholeOpen size={18}/>}</button>
            <button className="vs-icon" disabled={!editable || scenes.length >= 18 || busy || queued} aria-label={t("Duplicate scene", "Scène dupliceren", "Szene duplizieren")} onClick={() => {const copy = {...structuredClone(scene), id: sceneId()}; setScenes(rows => [...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)]); setDirty(true);}}><Copy size={17}/></button>
            <button className="vs-icon vs-delete" disabled={!editable || scenes.length <= 1 || busy || queued} aria-label={t("Delete scene", "Scène verwijderen", "Szene löschen")} onClick={() => {setScenes(rows => rows.filter(row => row.id !== scene.id)); setDirty(true);}}><Trash2 size={18}/></button>
            <button className="vs-icon" aria-label={t("Expand scene", "Scène uitklappen", "Szene aufklappen")} aria-expanded={expanded === scene.id} onClick={() => setExpanded(expanded === scene.id ? undefined : scene.id)}><ChevronDown size={20}/></button>
          </div>
          {expanded === scene.id && <fieldset id={`scene-${scene.id}`} className="vs-fields" disabled={!editable || busy || queued}><legend className="vs-sr">{t("Scene settings", "Scène-instellingen", "Szeneneinstellungen")} {index + 1}</legend>
            <label>{t("Image effect", "Beeldeffect", "Bildeffekt")}<Select value={scene.effect} onChange={event => change(scene.id, {effect: event.target.value as VideoScene["effect"]}, ["effect"])}><option value="static">{t("None", "Geen", "Keine")}</option><option value="zoom_in">{t("Slow zoom in", "Langzaam inzoomen", "Langsam hineinzoomen")}</option><option value="fade">{t("Fade", "Vervagen", "Überblenden")}</option></Select></label>
            <label>{t("Duration (seconds)", "Duur (seconden)", "Dauer (Sekunden)")}<input type="number" min={1} max={20} step={0.1} value={scene.duration_ms / 1000} onChange={event => change(scene.id, {duration_ms: Math.round(Number(event.target.value) * 1000)}, ["duration_ms"])}/></label>
            <label>{t("Photograph", "Foto", "Foto")}<Select value={scene.asset_id} onChange={event => change(scene.id, {asset_id: event.target.value}, ["asset_id"])}>{!photos.some(image => image.asset_id === scene.asset_id) && <option value={scene.asset_id}>{t("Current source photograph", "Huidige bronfoto", "Aktuelles Quellfoto")}</option>}{photos.map((image, i) => <option key={image.asset_id} value={image.asset_id}>{t("Photograph", "Foto", "Foto")} {i + 1}{image.usage ? ` · ${image.usage}` : ""}</option>)}</Select></label>
            <label>{t("Scene order", "Scènevolgorde", "Szenenreihenfolge")}<Select value={index} onChange={event => move(scene.id, Number(event.target.value))}>{scenes.map((row, i) => <option key={row.id} value={i}>{i + 1}</option>)}</Select></label>
            <label className="vs-full">{t("Scene text / narration / subtitles", "Scènetekst / voice-over / ondertitels", "Szenentext / Sprecher / Untertitel")} · {videoLanguages[language]}<textarea value={scene.texts[language]} maxLength={240} onChange={event => change(scene.id, {texts: {...scene.texts, [language]: event.target.value}}, ["texts." + language])}/></label>
            <div className="vs-full vs-scene-footer"><span className="vs-muted">{scene.texts[language].length}/240 · {t("One scene text supplies narration and subtitle files. The storyboard shows it over the image.", "Eén scènetekst wordt gebruikt voor voice-over en ondertitelbestanden. Het storyboard toont deze over de foto.", "Ein Szenentext liefert Sprecher- und Untertiteldateien. Das Storyboard zeigt ihn über dem Bild.")}</span><button disabled={dirty} onClick={() => void run(() => command("regenerate", {scene_ids: [scene.id], locales: [language]}))}><Sparkles size={15}/>{t("Refresh scene text", "Scènetekst vernieuwen", "Szenentext aktualisieren")}</button></div>
          </fieldset>}
        </article>)}
      </div>
      <button className="vs-add" disabled={!editable || busy || queued || scenes.length >= 18 || !scenes.length} onClick={() => {const added = {...structuredClone(scenes[scenes.length - 1]), id: sceneId(), locks: []}; setScenes(rows => [...rows, added]); setExpanded(added.id); setDirty(true);}}><Plus size={20}/>{t("Add scene", "Scène toevoegen", "Szene hinzufügen")}</button>
      <section className="vs-project"><h2>{t("Scene preview & JSON", "Scènevoorbeeld & JSON", "Szenenvorschau & JSON")}</h2>
        <label>{t("Storyboard scene", "Storyboardscène", "Storyboard-Szene")}<Select aria-label={t("Storyboard scene", "Storyboardscène", "Storyboard-Szene")} value={previewScene ?? ""} onChange={event => setPreviewScene(event.target.value || undefined)}><option value="">{t("Full rendered video", "Volledige gerenderde video", "Vollständig gerendertes Video")}</option>{scenes.map((scene, index) => <option key={scene.id} value={scene.id}>{index + 1} · {scene.texts[language]}</option>)}</Select></label>
        <label><input type="checkbox" checked={showSubtitles} onChange={event => setShowSubtitles(event.target.checked)}/>{t("Show subtitles during playback", "Ondertitels tijdens afspelen tonen", "Untertitel bei der Wiedergabe anzeigen")}</label>
        <details><summary>{dirty ? t("Inspect unsaved scene JSON", "Niet-opgeslagen scène-JSON bekijken", "Ungespeichertes Szenen-JSON ansehen") : t("Inspect saved scene JSON", "Opgeslagen scène-JSON bekijken", "Gespeichertes Szenen-JSON ansehen")}</summary><pre style={{whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxWidth: "100%"}}>{JSON.stringify(scenes, null, 2)}</pre></details>
      </section>
      {!valid && <p className="vs-error" role="alert">{t("Use 1–18 scenes, 1–20 seconds per scene, at most 180 seconds total and 1–240 characters per language. Text cannot contain markup or URLs.", "Gebruik 1–18 scènes, 1–20 seconden per scène, maximaal 180 seconden totaal en 1–240 tekens per taal. Tekst mag geen opmaak of URL’s bevatten.", "Verwenden Sie 1–18 Szenen, 1–20 Sekunden pro Szene, höchstens 180 Sekunden insgesamt und 1–240 Zeichen pro Sprache. Text darf kein Markup und keine URLs enthalten.")}</p>}
      <div className="vs-bottom-grid"><section className="vs-project"><h2><RefreshCw size={21}/>{t("Render & export", "Renderen en exporteren", "Rendern und exportieren")}</h2><p>{t("Save changes before rendering. Final renders produce all 12 language and format combinations.", "Sla wijzigingen op vóór het renderen. De definitieve render maakt alle 12 taal- en formaatcombinaties.", "Speichern Sie Änderungen vor dem Rendern. Die endgültige Ausgabe erzeugt alle 12 Sprach- und Formatkombinationen.")}</p><div className="vs-actions"><button disabled={!editable || dirty || busy || queued} onClick={() => void run(async () => {await mutation(`/video-projects/${project.id}/render`, "POST", {kind: "preview", locale: language, aspect}, project.version); setRenderKind("preview"); setQueued(true); setNotice(t("Preview queued. Status updates automatically.", "Voorbeeld staat in de wachtrij. Status wordt automatisch bijgewerkt.", "Vorschau in der Warteschlange. Der Status wird automatisch aktualisiert."));})}>{t("Regenerate preview", "Voorbeeld regenereren", "Vorschau neu erzeugen")}</button><button disabled={!editable || dirty || busy || queued} onClick={() => void run(async () => {await mutation(`/video-projects/${project.id}/render`, "POST", {kind: "final", locale: language, aspect}, project.version); setRenderKind("final"); setQueued(true);})}>{t("Render final videos", "Definitieve video’s renderen", "Endgültige Videos rendern")}</button><button disabled={busy || dirty} onClick={() => void run(async () => {apply((await api<VideoProject>(`/video-projects/${project.id}`)).data);})}>{t("Refresh status", "Status vernieuwen", "Status aktualisieren")}</button></div>
      {artifact && !dirty && <div className="vs-actions">{["mp4", "vtt", "srt"].map(format => <a key={format} href={download(artifact.id, format)} download>{format.toUpperCase()}</a>)}</div>}
      <p className="vs-muted">{t("AI-generated voice. Speech, timing and licensed assets are controlled by the configured backend worker.", "AI-gegenereerde stem. Spraak, timing en gelicentieerde media worden beheerd door de ingestelde backendworker.", "KI-generierte Stimme. Sprache, Timing und lizenzierte Medien werden vom konfigurierten Backend-Worker gesteuert.")}</p>
      {project.operations.map(op => <p className="vs-operation" key={op.id}>{({render: t("Render", "Render", "Rendern"), regenerate: t("Regenerate", "Regenereren", "Neu erzeugen"), publish: t("Publish", "Publicatie", "Veröffentlichung")} as Record<string, string>)[op.kind] ?? op.kind} · {op.locale?.toUpperCase() ?? "—"} · {statusLabel(locale, op.status)}{op.error_code && ` · ${op.error_code}`}</p>)}</section>
      <section className="vs-project"><h2><ShieldCheck size={21}/>{t("Versions & costs", "Versies en kosten", "Versionen und Kosten")}</h2><p>{t("Spent / budget", "Besteed / budget", "Ausgegeben / Budget")}: ${(project.costs.estimated_spend_usd_minor / 100).toFixed(2)} / ${(project.costs.budget_usd_minor / 100).toFixed(2)}</p><p>{t("Reserved", "Gereserveerd", "Reserviert")}: ${(project.costs.reserved_usd_minor / 100).toFixed(2)}</p><button aria-expanded={history} onClick={() => setHistory(!history)}>{t("Revision history", "Revisiegeschiedenis", "Revisionsverlauf")}</button>{history && project.history.map(row => <div className="vs-history" key={row.id}><span>{t("Revision", "Revisie", "Revision")} {row.number} · {new Date(row.created_at).toLocaleDateString(locale)}</span><button disabled={!editable || dirty || busy || queued || row.id === project.current_revision.id} onClick={() => void run(() => command("rollback", {revision_id: row.id}))}>{t("Restore", "Herstellen", "Wiederherstellen")}</button></div>)}</section></div>
      <section className="vs-project vs-publication" id="vs-publication"><h2><Upload size={21}/>{t("Review & publish", "Controleren en publiceren", "Prüfen und veröffentlichen")}</h2><p>{t("Review each final video before publishing. All four languages and three formats must pass quality checks. The published version stays live until replacement succeeds.", "Controleer elke definitieve video vóór publicatie. Alle vier talen en drie formaten moeten de kwaliteitscontroles doorstaan. De gepubliceerde versie blijft beschikbaar tot de vervanging slaagt.", "Prüfen Sie jedes endgültige Video vor der Veröffentlichung. Alle vier Sprachen und drei Formate müssen die Qualitätsprüfungen bestehen. Die veröffentlichte Version bleibt online, bis der Ersatz erfolgreich ist.")}</p>
        <div className="vs-review-grid">{finalArtifacts.map(item => <div key={item.id}><button disabled={item.status !== "ready" || dirty} onClick={() => {setSelectedArtifact(item.id); setLanguage(item.locale); setAspect(item.aspect); setLoadedArtifact(""); document.querySelector(".vs-preview")?.scrollIntoView({behavior: "smooth"});}}>{item.locale.toUpperCase()} · {item.aspect} · {statusLabel(locale, item.status)}</button><label><input type="checkbox" checked={reviewed.includes(item.id)} disabled={dirty || !publisher || !item.quality_json?.passed || !item.quality_json?.narrated || item.status !== "ready" || (loadedArtifact !== item.id && !reviewed.includes(item.id))} onChange={event => setReviewed(ids => event.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))}/>{t("Reviewed", "Gecontroleerd", "Geprüft")}</label></div>)}</div>
        {!publishableArtifacts(project) && <p className="vs-muted">{t("Waiting for 12 ready final videos with passed quality and narration checks.", "Wacht op 12 definitieve video’s met geslaagde kwaliteits- en spraakcontroles.", "Warten auf 12 fertige endgültige Videos mit bestandenen Qualitäts- und Sprachprüfungen.")}</p>}
        <label>{t("Publication reason", "Publicatiereden", "Veröffentlichungsgrund")}<input value={reason} minLength={10} maxLength={500} onChange={event => setReason(event.target.value)} placeholder={t("Describe your review (at least 10 characters)", "Beschrijf je controle (minimaal 10 tekens)", "Beschreiben Sie Ihre Prüfung (mindestens 10 Zeichen)")}/></label><button className="vs-primary" disabled={!publisher || !canPublish || busy || queued} onClick={() => void run(async () => {await command("publish", {revision_id: project.current_revision.id, reviewed_artifact_ids: reviewed, reason: reason.trim()}); setNotice(t("Video published successfully.", "Video succesvol gepubliceerd.", "Video erfolgreich veröffentlicht."));})}><Upload size={17}/>{t("Publish reviewed version", "Gecontroleerde versie publiceren", "Geprüfte Version veröffentlichen")}</button>
      </section>
      <VideoDirector key={project.id} project={project} locale={locale} disabled={!editable || dirty || busy || queued} onApplied={apply}/>
    </>}
  </div>;
}
