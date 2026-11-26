"use client";

import {useState} from "react";
import {mutation} from "../api-client";
import {feedPath} from "../feed-api";
import {useYachtAction, YachtActionState, type Locale} from "./yacht-actions";

type Grant = {id: string; version: number; md5: string; sha256: string; expires_at: string; reachability_status: string};
const ulid = "[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}";
export function FeedMediaControls({connectionId, locale, reload}: {connectionId: string; locale: Locale; reload: () => void}) {
  const action = useYachtAction();
  const [grant, setGrant] = useState<Grant>();
  const [changed, setChanged] = useState(false);
  const [probe, setProbe] = useState("");
  return <details><summary>{locale === "nl" ? "Feedfoto’s en rechten" : "Feed photos & rights"}</summary><p>Approve an existing public yacht image for this destination. The backend generates an unwatermarked feed variant and hashes its actual bytes. The current API has no approval-list endpoint; retain the returned grant ID and version.</p>
    <form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {const result = await mutation<Grant>(feedPath(connectionId) + "/listings/" + encodeURIComponent(String(data.get("listing"))) + "/media/" + encodeURIComponent(String(data.get("asset"))) + "/approve", "POST", {license_ref: String(data.get("license")), expires_at: new Date(String(data.get("expires"))).toISOString(), expected_version: Number(data.get("version")), unwatermarked_confirmed: true, rights_confirmed: true});setGrant(result.data);setChanged(true);});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Approve destination image</legend>
      <label>Listing ID<input name="listing" required pattern={ulid}/></label><label>Media asset ID<input name="asset" required pattern={ulid}/></label><label>Current grant version (0 for first approval)<input name="version" type="number" required min={0} defaultValue={0}/></label><label>License evidence reference<input name="license" required minLength={5} maxLength={200}/></label><label>Expiry (within 90 days)<input name="expires" type="datetime-local" required/></label><label><input type="checkbox" required/> I verified rights for syndication to this destination.</label><label><input type="checkbox" required/> I verified that the source image has no watermark.</label><button>Approve feed image</button>
    </fieldset></form>
    {grant && <dl className="feed-facts"><div><dt>Grant ID / version</dt><dd>{grant.id} / {grant.version}</dd></div><div><dt>MD5 of delivered bytes</dt><dd>{grant.md5}</dd></div><div><dt>SHA-256</dt><dd>{grant.sha256}</dd></div><div><dt>Reachability</dt><dd>{grant.reachability_status}</dd></div><div><dt>Expiry</dt><dd>{grant.expires_at}</dd></div></dl>}
    <form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {const result = await mutation<{id: string; reachability_status: string}>(feedPath(connectionId) + "/media/" + encodeURIComponent(String(data.get("grant"))) + "/probe", "POST", {});setGrant(previous => previous?.id === result.data.id ? {...previous, reachability_status: result.data.reachability_status} : previous);setProbe(result.data.reachability_status);});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Check external image access</legend><label>Grant ID<input key={grant?.id ?? "probe"} name="grant" required pattern={ulid} defaultValue={grant?.id}/></label><button>Probe feed image URL</button></fieldset></form>
    {probe && <p role="status">Image reachability: {probe}</p>}
    <form onSubmit={event => {event.preventDefault();const data = new FormData(event.currentTarget);void action.run(async () => {await mutation(feedPath(connectionId) + "/media/" + encodeURIComponent(String(data.get("grant"))) + "/revoke", "POST", {expected_version: Number(data.get("version"))});setGrant(undefined);setChanged(true);});}}><fieldset className="workspace-form" disabled={action.busy}><legend>Revoke destination image rights</legend><label>Grant ID<input key={grant?.id ?? "revoke"} name="grant" required pattern={ulid} defaultValue={grant?.id}/></label><label>Current grant version<input key={grant?.version ?? "version"} name="version" type="number" min={1} required defaultValue={grant?.version}/></label><label><input type="checkbox" required/> Revoke image delivery for this destination.</label><button>Revoke image rights</button></fieldset></form>
    {changed && <button type="button" onClick={reload}>Reload connection after media changes</button>}<YachtActionState action={action} locale={locale} reload={reload}/>
  </details>;
}
