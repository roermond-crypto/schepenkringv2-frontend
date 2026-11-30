import type { ListingPresentationData } from "./components/listing-presentation";

// Synthetic presentation fixtures only. Never sent to listing APIs or external feeds.
export type DraftExample = { id: string; scenario: string; office: string; broker: string; publicPath: string | null; listing: ListingPresentationData };
const sampleSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const example = (id: string, scenario: string, make: string, model: string, name: string | null, year: number | null, type: string, length: number, price: number, image: string): DraftExample => ({
  id, scenario, office: "Demo kantoor · Lelystad", broker: "Demo makelaar · Frank", publicPath: year ? `/nl/yachts/${sampleSlug(make)}/${sampleSlug(model)}/${year}/${sampleSlug(name ?? `${make} ${model}`)}-demo-${id}` : null,
  listing: {
    title: [make, model, name].filter(Boolean).join(" · "), status: "draft", location: "Lelystad (testlocatie)", asking_price_minor: price * 100, currency: "EUR",
    description: "Synthetisch voorbeeld voor de beoordeling van een jachtadvertentie. Deze boot is niet te koop. Een lichte salon, een praktische indeling en een ruime kuip vormen de basis van deze voorbeeldpresentatie. Alle gegevens en foto's dienen uitsluitend om de frontend te beoordelen.",
    yacht: { make, model, name, build_year: year, vessel_type: type, loa_cm: length, beam_cm: 360, draft_cm: type === "sailing_yacht" ? 195 : 95, hull_material: "Polyester" },
    images: [{ asset_id: `demo-${id}`, url: image, width: 1200, height: 800, alt_text: { nl: "Illustratieve jachtfoto — geen foto van een aangeboden boot" } }],
    specifications: [{ section_key: "engine", label_i18n: { nl: "Motor en uitrusting (testgegevens)" }, fields: [
      { field_key: "engine", repeat_instance_key: null, label_i18n: { nl: "Motor" }, value: type === "sailing_yacht" ? "Volvo Penta D1-30" : "Volvo Penta D4", unit: null, unknown: false },
      { field_key: "fuel", repeat_instance_key: null, label_i18n: { nl: "Brandstof" }, value: "Diesel", unit: null, unknown: false },
      { field_key: "equipment", repeat_instance_key: null, label_i18n: { nl: "Uitrusting" }, value: ["Kaartplotter", "Marifoon", "Walstroom"], unit: null, unknown: false },
    ] }],
  },
});
export const draftExamples: DraftExample[] = [
  example("sail01", "Zeiljacht", "Bavaria", "Cruiser 37", "Blue Wave", 2018, "sailing_yacht", 1130, 129500, "/images/hero-sailing.webp"),
  example("motor02", "Motorcruiser", "Beneteau", "Swift Trawler 35", "North Star", 2020, "motor_yacht", 1129, 289000, "/images/buy-a-boat.webp"),
  example("sport03", "Sportboot", "Jeanneau", "Cap Camarat 7.5", "Sea Breeze", 2022, "sport_boat", 774, 79500, "/images/hero-open-water.webp"),
  example("noname04", "Zonder scheepsnaam", "Hanse", "388", null, 2019, "sailing_yacht", 1140, 169000, "/images/sell-a-boat.webp"),
  example("year05", "Bouwjaar ontbreekt / corrigeren", "Linssen", "Grand Sturdy 35", "River Light", null, "motor_yacht", 1070, 215000, "/images/hero-harbor.webp"),
];
