"use client";

import { Select } from "./ui-select";
import { useEffect, useRef, useState } from "react";
import { chosenVariant, mediaPath, readyVariants, type Asset } from "../cms";

type Crop = {x: number; y: number; w: number; h: number};
type Point = {x: number; y: number};
type Recipe = {profile: string; crop: Crop | null; rotate_deg: number; flip_h: boolean; parent_variant_id: string | null; focal_point: Point | null; format: "webp"};
const initial: Recipe = {profile: "display", crop: null, rotate_deg: 0, flip_h: false, parent_variant_id: null, focal_point: null, format: "webp"};
const full: Crop = {x: 0, y: 0, w: 1, h: 1};

export function MediaTransform({asset, disabled, generate}: {
  asset: Asset; disabled: boolean; generate: (recipe: Recipe) => Promise<void>;
}) {
  const [steps, setSteps] = useState<Recipe[]>([initial]);
  const [cursor, setCursor] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const recipe = steps[cursor];
  const base = recipe.parent_variant_id ? chosenVariant(asset, recipe.parent_variant_id) : chosenVariant(asset);
  const source = mediaPath(base?.url, true);
  const crop = recipe.crop ?? full;
  const valid = crop.w > 0 && crop.h > 0 && crop.x + crop.w <= 1.000001 && crop.y + crop.h <= 1.000001;
  const fixed = recipe.profile === "avatar" || recipe.profile === "listing_card";
  function update(patch: Partial<Recipe>) {
    setSteps([...steps.slice(0,cursor+1), {...recipe, ...patch}]); setCursor(cursor+1);
  }

  useEffect(() => {
    if (!source || !valid) return;
    let cancelled = false;
    const image = new window.Image();
    image.onload = () => {
      const target = canvas.current;
      if (!target || cancelled) return;
      const sx = image.naturalWidth * crop.x, sy = image.naturalHeight * crop.y;
      const sw = image.naturalWidth * crop.w, sh = image.naturalHeight * crop.h;
      // Work at preview resolution. The queue always renders from the stored source.
      const scale = Math.min(1, 650 / Math.max(sw, sh));
      const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
      const swap = recipe.rotate_deg % 180 !== 0;
      const frame = document.createElement("canvas");
      frame.width = swap ? h : w; frame.height = swap ? w : h;
      const edit = frame.getContext("2d");
      const ctx = target.getContext("2d");
      if (!ctx || !edit) return;
      edit.translate(frame.width/2, frame.height/2);
      if (recipe.flip_h) edit.scale(-1,1);
      edit.rotate(recipe.rotate_deg * Math.PI/180);
      edit.drawImage(image,sx,sy,sw,sh,-w/2,-h/2,w,h);
      const aspect = recipe.profile === "avatar" ? 1 : 4/3;
      if (!fixed) {
        target.width = frame.width; target.height = frame.height; ctx.drawImage(frame,0,0); return;
      }
      const width = 320, height = Math.round(width/aspect);
      target.width = width; target.height = height;
      if (recipe.focal_point) {
        const cw = Math.min(frame.width, frame.height*aspect), ch = cw/aspect;
        const x = Math.max(0, Math.min(frame.width-cw, frame.width*recipe.focal_point.x-cw/2));
        const y = Math.max(0, Math.min(frame.height-ch, frame.height*recipe.focal_point.y-ch/2));
        ctx.drawImage(frame,x,y,cw,ch,0,0,width,height);
      } else {
        const ratio = Math.min(width/frame.width,height/frame.height);
        const dw = frame.width*ratio, dh = frame.height*ratio;
        ctx.drawImage(frame,(width-dw)/2,(height-dh)/2,dw,dh);
      }
    };
    image.src = source;
    return () => { cancelled = true; };
  }, [source, crop.x, crop.y, crop.w, crop.h, recipe.rotate_deg, recipe.flip_h, recipe.profile, recipe.focal_point, valid, fixed]);

  if (!source || asset.purpose === "brand_logo") return null;
  return <details className="cms-card">
    <summary>Bijsnijden, draaien en varianten</summary>
    <fieldset className="cms-stack cms-fieldset" disabled={disabled}>
      <canvas ref={canvas} className="cms-media-preview" role="img" aria-label="Benadering van de bewerkte uitsnede" hidden={!valid} />
      <div className="cms-fields">
        <label>Bron <Select value={recipe.parent_variant_id ?? ""} onChange={e => update({parent_variant_id:e.target.value || null, crop:null, rotate_deg:0, flip_h:false, focal_point:null})}>
          <option value="">Ongewijzigd origineel</option>{readyVariants(asset).map(v => <option key={v.id} value={v.id}>{v.recipe?.profile} · {v.width}×{v.height} · {v.format} · {v.id.slice(-6)}</option>)}
        </Select></label>
        <label>Profiel <Select value={recipe.profile} onChange={e => update({profile:e.target.value, focal_point:null})}>
          {["display","hero_desktop","hero_mobile","listing_card","avatar"].map(p => <option key={p}>{p}</option>)}
        </Select></label>
        <label>Rotatie <Select value={recipe.rotate_deg} onChange={e => update({rotate_deg:Number(e.target.value)})}>{[0,90,180,270].map(n => <option key={n} value={n}>{n}°</option>)}</Select></label>
        <label>Horizontaal spiegelen <input type="checkbox" checked={recipe.flip_h} onChange={e => update({flip_h:e.target.checked})} /></label>
      </div>
      <label>Uitsnede aanpassen <input type="checkbox" checked={recipe.crop !== null} onChange={e => update({crop:e.target.checked ? full : null})} /></label>
      {recipe.crop && <div className="cms-fields">{([["x","Links"],["y","Boven"],["w","Breedte"],["h","Hoogte"]] as const).map(([key,label]) =>
        <label key={key}>{label} (%) <input type="number" min={key === "w" || key === "h" ? 1 : 0} max={100}
          value={Math.round(crop[key]*100)} onChange={e => update({crop:{...crop,[key]:Number(e.target.value)/100}})} /></label>)}</div>}
      {fixed && <><label>Scherpstelpunt voor uitsnede <input type="checkbox" checked={recipe.focal_point !== null} onChange={e => update({focal_point:e.target.checked ? {x:.5,y:.5} : null})} /></label>
        {recipe.focal_point && <div className="cms-fields">{(["x","y"] as const).map(key => <label key={key}>{key === "x" ? "Horizontaal" : "Verticaal"} (%)
          <input type="range" min={0} max={100} value={Math.round(recipe.focal_point![key]*100)} onChange={e => update({focal_point:{...recipe.focal_point!,[key]:Number(e.target.value)/100}})} /></label>)}</div>}</>}
      {!valid && <p role="alert">De uitsnede moet volledig binnen de afbeelding vallen.</p>}
      <div className="cms-actions">
        <button type="button" disabled={!cursor} onClick={() => setCursor(cursor-1)}>Ongedaan maken</button>
        <button type="button" disabled={cursor === steps.length-1} onClick={() => setCursor(cursor+1)}>Opnieuw</button>
        <button type="button" onClick={() => update(initial)}>Origineel herstellen</button>
        <button type="button" disabled={!valid} onClick={() => void generate(recipe)}>WebP-variant maken</button>
      </div>
    </fieldset>
  </details>;
}
