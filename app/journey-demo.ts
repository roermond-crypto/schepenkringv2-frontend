export type JourneyView = "seller" | "checklist" | "marketplace" | "inbox" | "contracts" | "migration";
export type PhotoGroup = "unclassified" | "exterior" | "interior" | "engine" | "helm" | "documents";
export type DemoPhoto = { id: string; name: string; url: string; group: PhotoGroup };
export type DemoSeller = { name: string; email: string; phone: string; address: string; language: string; make: string; model: string; boatName: string; year: string; type: string; price: string; mooring: string; branch: string; notes: string; consent: boolean; engineYear: string; engineHours: string; length: string; ownerProof: boolean };
export type DemoOffer = { id: string; yacht?: string; amount: number; name: string; email: string; conditions: string; status: "proposed" | "accepted" | "rejected" | "countered"; versions: { amount: number; by: string }[] };
export type DemoMessage = { id: string; author: string; body: string; time: string };
export type DemoThread = { id: string; subject: string; tag: string; branch: string; assigned: boolean; unread: boolean; needsAction: boolean; draft?: string; internalNote?: string; audience: "all" | "seller" | "buyer"; messages: DemoMessage[] };
export type MigrationPhase = "idle" | "preview" | "imported" | "rolled_back";
export type JourneyState = { version: 1; brand: string; seller: DemoSeller; saved: boolean; photos: DemoPhoto[]; offers: DemoOffer[]; threads: DemoThread[]; gates: boolean[]; migrationRuns: Record<string, MigrationPhase> };
export const groups: Record<PhotoGroup, string> = { unclassified: "Nog niet ingedeeld", exterior: "Buitenkant", interior: "Interieur", engine: "Motorruimte", helm: "Stuurstand", documents: "Documenten" };
export const branches = ["Roermond", "Loosdrecht", "Sneek"];
export const money = (amount: number) => new Intl.NumberFormat("nl-NL", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);
export const uid = () => crypto.randomUUID();
export const stamp = () => new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit" }).format(new Date());
export const emptySeller: DemoSeller = { name: "", email: "", phone: "", address: "", language: "nl", make: "", model: "", boatName: "", year: "", type: "motor", price: "", mooring: "", branch: "Roermond", notes: "", consent: false, engineYear: "", engineHours: "", length: "", ownerProof: false };
export const sampleSeller: DemoSeller = { ...emptySeller, name: "Jan de Vries", email: "jan@example.test", phone: "+31612345678", address: "Havenstraat 12, Roermond", make: "Linssen", model: "Grand Sturdy 35.0", boatName: "Vrijbuiter", year: "2008", type: "motor", price: "50000", mooring: "Jachthaven Roermond", consent: true };
export const initialJourney: JourneyState = { version: 1, brand: "NauticSecure", seller: { ...emptySeller }, saved: false, photos: [], offers: [], gates: [false, false, false, false], migrationRuns: {}, threads: [
  { id: "welcome", subject: "Welkom bij je verkoopteam", tag: "Verkoper", branch: "Roermond", assigned: true, unread: true, needsAction: false, audience: "seller", messages: [{ id: "welcome-1", author: "Eva · makelaar", body: "Welkom! Meld je boot aan met het korte formulier. Daarna zie je precies welke gegevens en foto's nog ontbreken. Je kunt hier altijd een vraag stellen.", time: "09:15" }] },
  { id: "viewing", subject: "Bezichtiging · Bavaria Cruiser 37", tag: "Koper", branch: "Sneek", assigned: false, unread: true, needsAction: true, audience: "buyer", messages: [{ id: "viewing-1", author: "Noor · koper", body: "Goedemorgen, is een bezichtiging op zaterdag mogelijk? Ik hoor graag welke tijd het beste uitkomt.", time: "08:42" }] },
] };

export function checklist(state: JourneyState) {
  const s = state.seller;
  return [
    { key: "make", label: "Merk en model", group: "Bootgegevens", done: !!s.make && !!s.model },
    { key: "year", label: "Bouwjaar van de boot", group: "Bootgegevens", done: !!s.year },
    { key: "length", label: "Lengte over alles", group: "Bootgegevens", done: !!s.length },
    { key: "price", label: "Vraagprijs", group: "Bootgegevens", done: Number(s.price) > 0 },
    { key: "mooring", label: "Ligplaats", group: "Bootgegevens", done: !!s.mooring },
    { key: "engineYear", label: "Bouwjaar motor", group: "Motor", done: !!s.engineYear, applicable: s.type !== "sail" },
    { key: "engineHours", label: "Motoruren", group: "Motor", done: s.engineHours !== "", applicable: s.type !== "sail" },
    ...(["exterior", "interior", "engine"] as PhotoGroup[]).map(group => ({ key: `photo-${group}`, label: `Foto's: ${groups[group].toLowerCase()}`, group: "Foto's", done: state.photos.some(p => p.group === group), applicable: group !== "engine" || s.type !== "sail" })),
    { key: "ownerProof", label: "Eigendomsbewijs voor beoordeling", group: "Documenten", done: s.ownerProof },
  ].filter(item => item.applicable !== false);
}

const databaseName = "nauticsecure-task15-frontend-demo";
async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("journey");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readJourney(): Promise<JourneyState> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("journey", "readonly");
    const request = transaction.objectStore("journey").get("current");
    request.onsuccess = () => resolve(request.result?.version === 1 ? { ...structuredClone(initialJourney), ...request.result } : structuredClone(initialJourney));
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => db.close();
  });
}
export async function writeJourney(state: JourneyState): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("journey", "readwrite");
    transaction.objectStore("journey").put(state, "current");
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
    transaction.onerror = () => reject(transaction.error);
  });
}

export function downloadText(filename: string, contents: string, type = "text/plain;charset=utf-8") {
  const isPdf = type === "application/pdf";
  const url = isPdf ? `data:application/pdf;base64,${btoa(Array.from(new TextEncoder().encode(contents), byte => String.fromCharCode(byte)).join(""))}`
    : URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a"); link.href = url; link.download = filename; link.hidden = true;
  document.body.append(link); link.click(); link.remove();
  if (!isPdf) setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** A small, valid PDF built from public demo listing data only. */
export function downloadBrochure(listing = { title: "Linssen Grand Sturdy 35.0", year: 2008, length: "10,70", location: "Roermond", price: 50000 }) {
  const escape = (value: string) => value.replace(/[()\\]/g, "\\$&");
  const text = `BT /F1 22 Tf 50 780 Td (NauticSecure - DEMO brochure) Tj 0 -42 Td /F1 16 Tf (${escape(listing.title)}) Tj 0 -30 Td /F1 12 Tf (${listing.year} | ${listing.length} m | ${escape(listing.location)} | EUR ${listing.price}) Tj 0 -32 Td (Public demo listing. No private documents included.) Tj ET`;
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${text.length} >>\nstream\n${text}\nendstream`];
  let pdf = "%PDF-1.4\n"; const offsets = [0];
  objects.forEach((object, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  downloadText(`${listing.title.replace(/[^a-zA-Z0-9]/g, "-")}-demo.pdf`, pdf, "application/pdf");
}
