/**
 * Central presentation rules for yacht specifications (public page, broker preview).
 * Turns registry fields into readable, translated labels, values and verified units.
 * Option labels mirror the backend FieldRegistry::OPTION_LABELS (nl, en, de) plus French.
 * Rules: prefer an API label that is a real translation, never invent a unit, hide empty/unknown/internal fields.
 */
import { intlLocale, type Locale } from "./i18n";

type Words = { nl: string; en: string; de: string; fr: string };
type Labels = Record<string, string>;
export type SpecFieldInput = { field_key: string; repeat_instance_key: string | null; type?: string; label_i18n: Labels; value: unknown; value_label_i18n?: Labels | Labels[] | null; unit: string | null; unknown: boolean };
export type SpecSectionInput = { section_key: string; label_i18n: Labels; fields: SpecFieldInput[] };
export type SpecRow = { key: string; label: string; value: string };
export type SpecGroup = { key: string; title: string; rows: SpecRow[]; instances: { title: string; rows: SpecRow[] }[]; checklist: boolean };

const w = (nl: string, en: string, de: string, fr: string): Words => ({ nl, en, de, fr });
const pick = (words: Words, locale: Locale) => words[locale];

/** Option values (registry enum keys). Keys are normalised to kebab-case. */
const OPTIONS: Record<string, Words> = {
  // Sale class
  "used": w("Gebruikt", "Used", "Gebraucht", "Occasion"), "used-excharter": w("Gebruikt (ex-charter)", "Used (ex-charter)", "Gebraucht (Ex-Charter)", "Occasion (ex-charter)"),
  "demo-inwater": w("Demonstratieboot (te water)", "Demo boat (in water)", "Vorführboot (im Wasser)", "Bateau de démonstration (à l’eau)"), "demo-exhibition": w("Demonstratieboot (beurs)", "Demo boat (exhibition)", "Vorführboot (Messe)", "Bateau de démonstration (salon)"),
  "new": w("Nieuw", "New", "Neu", "Neuf"), "new-instock": w("Nieuw (op voorraad)", "New (in stock)", "Neu (auf Lager)", "Neuf (en stock)"), "new-inorder": w("Nieuw (in bestelling)", "New (on order)", "Neu (bestellt)", "Neuf (commandé)"),
  "new-onorder": w("Nieuw (op bestelling)", "New (to order)", "Neu (auf Bestellung)", "Neuf (sur commande)"), "not-applicable": w("Niet van toepassing", "Not applicable", "Nicht zutreffend", "Non applicable"),
  // Advert type
  "boat": w("Boot", "Boat", "Boot", "Bateau"), "trailer": w("Trailer", "Trailer", "Trailer", "Remorque"), "engine": w("Motor", "Engine", "Motor", "Moteur"), "mooring": w("Ligplaats", "Mooring", "Liegeplatz", "Place d’amarrage"), "other": w("Overig", "Other", "Sonstiges", "Autre"),
  // Boat category
  "sail-cabin": w("Kajuitzeilboot", "Cabin sailboat", "Kajütsegelboot", "Voilier habitable"), "sail-catamaran": w("Zeilcatamaran", "Sailing catamaran", "Segelkatamaran", "Catamaran à voile"), "sail-classic": w("Klassiek zeiljacht", "Classic sailing yacht", "Klassische Segelyacht", "Voilier classique"),
  "sail-cruising": w("Toerzeiljacht", "Cruising sailboat", "Fahrtensegler", "Voilier de croisière"), "sail-daysailer": w("Dagzeiler", "Daysailer", "Tagessegler", "Day-boat"), "sail-decksaloon": w("Decksaloonjacht", "Deck saloon", "Decksalon-Yacht", "Voilier deck saloon"),
  "sail-dinghy": w("Zeiljol", "Sailing dinghy", "Segeljolle", "Dériveur"), "sail-flat": w("Platbodem", "Flat-bottom sailboat", "Plattbodenschiff", "Voilier à fond plat"), "sail-gulet": w("Gulet", "Gulet", "Gulet", "Goélette"), "sail-hull": w("Zeilcasco", "Sailboat hull", "Segelrumpf", "Coque de voilier"),
  "sail-motorsailer": w("Motorsailer", "Motorsailer", "Motorsegler", "Motorsailer"), "sail-racing": w("Wedstrijdzeiljacht", "Racing sailboat", "Regattayacht", "Voilier de régate"), "sail-trimaran": w("Zeiltrimaran", "Sailing trimaran", "Segeltrimaran", "Trimaran à voile"), "sail-yacht": w("Zeiljacht", "Sailing yacht", "Segelyacht", "Voilier"),
  "power-airboat": w("Airboat", "Airboat", "Airboat", "Hydroglisseur"), "power-bowrider": w("Bowrider", "Bowrider", "Bowrider", "Bowrider"), "power-cabin": w("Kajuitmotorboot", "Cabin motorboat", "Kajütmotorboot", "Bateau à moteur habitable"), "power-cargo": w("Vrachtschip", "Cargo vessel", "Frachtschiff", "Navire de charge"),
  "power-catamaran": w("Motorcatamaran", "Power catamaran", "Motorkatamaran", "Catamaran à moteur"), "power-centerconsole": w("Center console", "Center console", "Center Console", "Console centrale"), "power-classic": w("Klassiek motorjacht", "Classic motor yacht", "Klassische Motoryacht", "Yacht à moteur classique"),
  "power-cruiser": w("Motorkruiser", "Cruiser", "Kajütkreuzer", "Cruiser"), "power-cuddycabin": w("Cuddy cabin", "Cuddy cabin", "Cuddy Cabin", "Cuddy cabin"), "power-daycruiser": w("Daycruiser", "Day cruiser", "Daycruiser", "Day cruiser"), "power-deck": w("Dekboot", "Deck boat", "Deckboot", "Deck boat"),
  "power-diving": w("Duikboot", "Diving boat", "Tauchboot", "Bateau de plongée"), "power-dualconsole": w("Dual console", "Dual console", "Dual Console", "Double console"), "power-fishing": w("Visboot", "Fishing boat", "Angelboot", "Bateau de pêche"), "power-floatinghome": w("Drijvende woning", "Floating home", "Schwimmendes Haus", "Maison flottante"),
  "power-hardtop": w("Hardtop", "Hardtop", "Hardtop", "Hardtop"), "power-highperformance": w("Speedboot (high performance)", "High-performance boat", "Hochleistungsboot", "Bateau haute performance"), "power-houseboat": w("Woonboot", "Houseboat", "Hausboot", "Péniche habitable"), "power-hull": w("Motorbootcasco", "Motorboat hull", "Motorbootrumpf", "Coque de bateau à moteur"),
  "power-narrow": w("Narrowboat", "Narrowboat", "Narrowboat", "Narrowboat"), "power-passenger": w("Passagiersschip", "Passenger vessel", "Fahrgastschiff", "Navire à passagers"), "power-pilothouse": w("Pilothouse", "Pilothouse", "Pilothouse", "Timonerie"), "power-pontoon": w("Pontonboot", "Pontoon boat", "Pontonboot", "Bateau ponton"),
  "power-runabout": w("Runabout", "Runabout", "Runabout", "Runabout"), "power-sloep": w("Sloep", "Sloop (Dutch sloep)", "Sloep", "Sloep (chaloupe)"), "power-skiandwake": w("Ski- en wakeboardboot", "Ski and wake boat", "Ski- und Wakeboot", "Bateau de ski et wake"), "power-sport": w("Sportboot", "Sports boat", "Sportboot", "Bateau de sport"),
  "power-submarine": w("Onderzeeër", "Submarine", "U-Boot", "Sous-marin"), "power-trawler": w("Trawler", "Trawler", "Trawler", "Trawler"), "power-trimaran": w("Motortrimaran", "Power trimaran", "Motortrimaran", "Trimaran à moteur"), "power-utility": w("Werkboot", "Utility boat", "Arbeitsboot", "Bateau de travail"),
  "power-walkaround": w("Walkaround", "Walkaround", "Walkaround", "Walkaround"), "power-yacht": w("Motorjacht", "Motor yacht", "Motoryacht", "Yacht à moteur"),
  "inflatable-rib": w("RIB", "RIB", "RIB", "Semi-rigide"), "inflatable-soft": w("Rubberboot", "Inflatable boat", "Schlauchboot", "Pneumatique"), "inflatable-rafting": w("Raftingboot", "Rafting boat", "Raftingboot", "Raft"),
  "small-canoe": w("Kano", "Canoe", "Kanu", "Canoë"), "small-dinghy": w("Bijboot", "Dinghy", "Beiboot", "Annexe"), "small-fishing": w("Klein visbootje", "Small fishing boat", "Kleines Angelboot", "Petit bateau de pêche"), "small-kayak": w("Kajak", "Kayak", "Kajak", "Kayak"),
  "small-pedal": w("Waterfiets", "Pedal boat", "Tretboot", "Pédalo"), "small-rowing": w("Roeiboot", "Rowing boat", "Ruderboot", "Barque à rames"), "pwc-jetski": w("Jetski", "Jet ski", "Jetski", "Jet-ski"), "pwc-gadget": w("Waterspeelgoed", "Water gadget", "Wasserspielzeug", "Jouet nautique"),
  // VAT
  "paid": w("Btw betaald", "VAT paid", "MwSt. bezahlt", "TVA payée"), "not-paid": w("Btw niet betaald", "VAT not paid", "MwSt. nicht bezahlt", "TVA non payée"), "unknown": w("Onbekend", "Unknown", "Unbekannt", "Inconnu"),
  // CE
  "a": w("A (oceaan)", "A (ocean)", "A (Hochsee)", "A (haute mer)"), "b": w("B (open zee)", "B (offshore)", "B (außerhalb von Küstengewässern)", "B (au large)"),
  "c": w("C (kustwateren)", "C (inshore)", "C (küstennahe Gewässer)", "C (côtier)"), "d": w("D (beschutte wateren)", "D (sheltered waters)", "D (geschützte Gewässer)", "D (eaux protégées)"),
  "exempt": w("Vrijgesteld", "Exempt", "Ausgenommen", "Exempté"),
  // Hull
  "displacement": w("Verdringer", "Displacement", "Verdränger", "Déplacement"), "semi-displacement": w("Halfplanerend", "Semi-displacement", "Halbgleiter", "Semi-déplacement"), "planing": w("Planerend", "Planing", "Gleiter", "Planant"),
  "hard-chine": w("Knikspant", "Hard chine", "Knickspant", "Bouchain vif"), "round-bilge": w("Rondspant", "Round bilge", "Rundspant", "Bouchain rond"),
  // Colours
  "white": w("Wit", "White", "Weiß", "Blanc"), "black": w("Zwart", "Black", "Schwarz", "Noir"), "blue": w("Blauw", "Blue", "Blau", "Bleu"), "red": w("Rood", "Red", "Rot", "Rouge"), "green": w("Groen", "Green", "Grün", "Vert"), "yellow": w("Geel", "Yellow", "Gelb", "Jaune"),
  "brown": w("Bruin", "Brown", "Braun", "Marron"), "beige": w("Beige", "Beige", "Beige", "Beige"), "orange": w("Oranje", "Orange", "Orange", "Orange"), "violet": w("Paars", "Violet", "Violett", "Violet"), "pink": w("Roze", "Pink", "Rosa", "Rose"), "turquoise": w("Turquoise", "Turquoise", "Türkis", "Turquoise"),
  "offwhite": w("Gebroken wit", "Off-white", "Gebrochenes Weiß", "Blanc cassé"), "grey": w("Grijs", "Grey", "Grau", "Gris"), "gold": w("Goud", "Gold", "Gold", "Or"), "silver": w("Zilver", "Silver", "Silber", "Argent"), "bronze": w("Brons", "Bronze", "Bronze", "Bronze"),
  // Cockpit / steering / keel
  "aft": w("Achterkuip", "Aft cockpit", "Achtercockpit", "Cockpit arrière"), "center": w("Middenkuip", "Center cockpit", "Mittelcockpit", "Cockpit central"), "double": w("Dubbele kuip", "Double cockpit", "Doppelcockpit", "Double cockpit"), "pilothouse": w("Stuurhuis", "Pilothouse", "Steuerhaus", "Timonerie"),
  "tiller": w("Helmstok", "Tiller", "Pinne", "Barre franche"), "single-wheel": w("Stuurwiel", "Single wheel", "Einzelrad", "Barre à roue"), "dual-wheel": w("Dubbel stuurwiel", "Twin wheels", "Doppelrad", "Double barre à roue"),
  "both": w("Dubbel", "Both", "Beide", "Les deux"), "inside": w("Binnen", "Inside", "Innen", "Intérieur"), "outside": w("Buiten", "Outside", "Außen", "Extérieur"), "flybridge": w("Flybridge", "Flybridge", "Flybridge", "Flybridge"),
  "fin": w("Vinkiel", "Fin keel", "Flossenkiel", "Quille aileron"), "full": w("Langkiel", "Full keel", "Langkiel", "Quille longue"), "bulb": w("Bulbkiel", "Bulb keel", "Bombenkiel", "Quille à bulbe"), "winged": w("Vleugelkiel", "Winged keel", "Flügelkiel", "Quille à ailettes"),
  "twin": w("Kimkiel", "Twin keel", "Kimmkiel", "Biquille"), "swing": w("Zwenkkiel", "Swing keel", "Schwenkkiel", "Quille pivotante"), "lifting": w("Hefkiel", "Lifting keel", "Hubkiel", "Quille relevable"), "canting": w("Kantelkiel", "Canting keel", "Neigekiel", "Quille pendulaire"),
  "daggerboard": w("Steekzwaard", "Daggerboard", "Steckschwert", "Dérive sabre"), "flat": w("Platte bodem", "Flat bottom", "Flachboden", "Fond plat"), "fixed": w("Vaste kiel", "Fixed keel", "Fester Kiel", "Quille fixe"),
  // Heating / propulsion
  "ac": w("Airco", "Air conditioning", "Klimaanlage", "Climatisation"), "gas": w("Gas", "Gas", "Gas", "Gaz"), "electric": w("Elektrisch", "Electric", "Elektrisch", "Électrique"), "diesel": w("Diesel", "Diesel", "Diesel", "Diesel"),
  "outboard": w("Buitenboordmotor", "Outboard", "Außenborder", "Hors-bord"), "stern": w("Hekaandrijving", "Sterndrive", "Z-Antrieb", "Embase Z-drive"), "vdrive": w("V-drive", "V-drive", "V-Antrieb", "V-drive"), "shaft": w("Schroefas", "Shaft drive", "Wellenantrieb", "Ligne d’arbre"),
  "jet": w("Waterjet", "Jet drive", "Jetantrieb", "Hydrojet"), "sail": w("Zeil", "Sail", "Segel", "Voile"), "pod": w("Pod-aandrijving", "Pod drive", "Pod-Antrieb", "Propulsion POD"), "surface": w("Oppervlakteaandrijving", "Surface drive", "Oberflächenantrieb", "Hélice de surface"),
  "hydraulic": w("Hydraulisch", "Hydraulic", "Hydraulisch", "Hydraulique"), "forward": w("Voorwaarts", "Forward drive", "Vorwärtsantrieb", "Propulsion avant"),
  // Materials
  "stainless": w("RVS", "Stainless steel", "Edelstahl", "Inox"), "steel": w("Staal", "Steel", "Stahl", "Acier"), "aluminum": w("Aluminium", "Aluminium", "Aluminium", "Aluminium"), "aluminium": w("Aluminium", "Aluminium", "Aluminium", "Aluminium"),
  "plastic": w("Kunststof", "Plastic", "Kunststoff", "Plastique"), "grp": w("Polyester (GVK)", "GRP", "GFK", "Polyester (PRV)"), "gvk": w("Polyester (GVK)", "GRP", "GFK", "Polyester (PRV)"), "polyester": w("Polyester", "Polyester", "Polyester", "Polyester"),
  "wood": w("Hout", "Wood", "Holz", "Bois"), "carbonfibre": w("Carbon", "Carbon fibre", "Carbon", "Carbone"), "steel-wire": w("Staaldraad", "Steel wire", "Stahldraht", "Câble acier"), "steel-rod": w("Staaldraad (rod)", "Steel rod", "Stahlstange", "Tige acier"),
  "carbon-rod": w("Carbon (rod)", "Carbon rod", "Carbonstange", "Tige carbone"), "synthetic-fibre": w("Synthetische vezel", "Synthetic fibre", "Kunstfaser", "Fibre synthétique"), "natural-fibre": w("Natuurvezel", "Natural fibre", "Naturfaser", "Fibre naturelle"),
  "canvas": w("Canvas", "Canvas", "Segeltuch", "Toile"), "nylon": w("Nylon", "Nylon", "Nylon", "Nylon"), "kevlar": w("Kevlar", "Kevlar", "Kevlar", "Kevlar"), "dyneema": w("Dyneema", "Dyneema", "Dyneema", "Dyneema"),
  "pentex": w("Pentex", "Pentex", "Pentex", "Pentex"), "aramid": w("Aramide", "Aramid", "Aramid", "Aramide"), "vectran": w("Vectran", "Vectran", "Vectran", "Vectran"), "concrete": w("Beton", "Concrete", "Beton", "Béton"),
  // Sail plan / furling
  "sloop": w("Sloep-tuig (sloop)", "Sloop", "Slup", "Sloop"), "ketch": w("Kits", "Ketch", "Ketsch", "Ketch"), "yawl": w("Yawl", "Yawl", "Yawl", "Yawl"), "cutter": w("Kotter", "Cutter", "Kutter", "Cotre"),
  "none": w("Geen", "None", "Keine", "Aucun"), "yes": w("Ja", "Yes", "Ja", "Oui"), "mast": w("Mastrolsysteem", "In-mast furling", "Mastrollreff", "Enrouleur de mât"), "boom": w("Giekrolsysteem", "In-boom furling", "Baumrollreff", "Enrouleur de bôme"), "roller": w("Rolfok-systeem", "Roller furling", "Rollreff", "Enrouleur de génois"),
  // Engines
  "manual": w("Handmatig", "Manual", "Manuell", "Manuel"), "electric-manual": w("Elektrisch en handmatig", "Electric and manual", "Elektrisch und manuell", "Électrique et manuel"), "inboard": w("Binnenboordmotor", "Inboard", "Innenborder", "In-bord"),
  "gasoline": w("Benzine", "Petrol", "Benzin", "Essence"), "solar": w("Zonne-energie", "Solar", "Solar", "Solaire"), "hybrid": w("Hybride", "Hybrid", "Hybrid", "Hybride"), "gasoline-oil": w("Benzine-olie (mengsmering)", "Petrol-oil mix", "Benzin-Öl-Gemisch", "Mélange essence-huile"),
  "propane": w("Propaan", "Propane", "Propan", "Propane"), "ethanol": w("Ethanol", "Ethanol", "Ethanol", "Éthanol"), "steam": w("Stoom", "Steam", "Dampf", "Vapeur"),
  "seawater": w("Buitenwaterkoeling", "Raw-water cooling", "Seewasserkühlung", "Refroidissement eau de mer"), "keel": w("Kielkoeling", "Keel cooling", "Kielkühlung", "Refroidissement par la quille"), "two-circuits": w("Tweekringkoeling", "Two-circuit cooling", "Zweikreiskühlung", "Double circuit de refroidissement"), "builtin": w("Ingebouwd", "Built-in", "Eingebaut", "Intégré"),
};

/** Vessel types used by listings and cards (config/yachts.php). */
const VESSEL_TYPES: Record<string, Words> = {
  motor_yacht: w("Motorjacht", "Motor yacht", "Motoryacht", "Yacht à moteur"), sailing_yacht: w("Zeiljacht", "Sailing yacht", "Segelyacht", "Voilier"),
  sloop: w("Sloep", "Sloop", "Sloep", "Sloep"), catamaran: w("Catamaran", "Catamaran", "Katamaran", "Catamaran"), rib: w("RIB", "RIB", "RIB", "Semi-rigide"),
  tender: w("Tender", "Tender", "Beiboot", "Annexe"), barge: w("Aak / platbodem", "Barge", "Plattbodenschiff", "Péniche"), other: w("Overig", "Other", "Sonstiges", "Autre"),
};

/** Readable field labels; replaces legacy YachtShift wording and section numbers. */
const FIELDS: Record<string, Words> = {
  sale_class: w("Nieuw of gebruikt", "New or used", "Neu oder gebraucht", "Neuf ou occasion"),
  advert_type: w("Soort advertentie", "Listing type", "Anzeigenart", "Type d’annonce"),
  boat_category: w("Categorie", "Category", "Kategorie", "Catégorie"),
  public_reference: w("Referentie", "Reference", "Referenz", "Référence"),
  berth_country: w("Ligplaats (land)", "Berth country", "Liegeplatz (Land)", "Pays d’amarrage"),
  berth_location: w("Ligplaats", "Berth", "Liegeplatz", "Amarrage"),
  headroom_m: w("Stahoogte", "Headroom", "Stehhöhe", "Hauteur sous barrots"),
  air_draft_m: w("Doorvaarthoogte", "Air draft", "Durchfahrtshöhe", "Tirant d’air"),
  lowered_air_draft_m: w("Kruiphoogte", "Lowered air draft", "Durchfahrtshöhe (abgesenkt)", "Tirant d’air abaissé"),
  displacement_kg: w("Waterverplaatsing", "Displacement", "Verdrängung", "Déplacement"),
  hydraulic_steering: w("Hydraulische besturing", "Hydraulic steering", "Hydraulische Steuerung", "Direction hydraulique"),
  steering_position: w("Stuurpositie", "Steering position", "Steuerstand", "Poste de pilotage"),
  berths_fixed: w("Vaste slaapplaatsen", "Fixed berths", "Feste Kojen", "Couchages fixes"),
  berths_extra: w("Extra slaapplaatsen", "Extra berths", "Zusätzliche Kojen", "Couchages supplémentaires"),
  aft_cabin: w("Achterkajuit", "Aft cabin", "Achterkajüte", "Cabine arrière"),
  cabins_total: w("Hutten", "Cabins", "Kabinen", "Cabines"),
  toilets_total: w("Toiletten", "Toilets", "Toiletten", "Toilettes"),
  toilets_electric: w("Elektrische toiletten", "Electric toilets", "Elektrische Toiletten", "Toilettes électriques"),
  heating_detail: w("Verwarming", "Heating", "Heizung", "Chauffage"),
  vat_status: w("Btw", "VAT", "MwSt.", "TVA"),
  builder: w("Werf", "Builder", "Werft", "Chantier"),
  designer: w("Ontwerper", "Designer", "Konstrukteur", "Architecte"),
  ce_category: w("CE-categorie", "CE category", "CE-Kategorie", "Catégorie CE"),
  hull_type: w("Rompvorm", "Hull shape", "Rumpfform", "Forme de coque"),
  hull_colour: w("Rompkleur", "Hull colour", "Rumpffarbe", "Couleur de coque"),
  hull_material: w("Rompmateriaal", "Hull material", "Rumpfmaterial", "Matériau de coque"),
  deck_colour: w("Kleur dek en opbouw", "Deck colour", "Deckfarbe", "Couleur du pont"),
  deck_material: w("Materiaal dek en opbouw", "Deck material", "Deckmaterial", "Matériau du pont"),
  windows: w("Ramen", "Windows", "Fenster", "Hublots"),
  freshwater_tank_l: w("Watertank", "Fresh water tank", "Frischwassertank", "Réservoir d’eau douce"),
  wastewater_tank_l: w("Vuilwatertank", "Waste water tank", "Abwassertank", "Réservoir d’eaux usées"),
  wastewater_tank_material: w("Materiaal vuilwatertank", "Waste tank material", "Material Abwassertank", "Matériau réservoir eaux usées"),
  freshwater_tank_material: w("Materiaal watertank", "Water tank material", "Material Wassertank", "Matériau réservoir d’eau"),
  fuel_tank_l: w("Brandstoftank(s)", "Fuel tank(s)", "Kraftstofftank(s)", "Réservoir(s) de carburant"),
  fuel_tank_material: w("Materiaal brandstoftank", "Fuel tank material", "Material Kraftstofftank", "Matériau réservoir carburant"),
  number_of_engines: w("Aantal motoren", "Number of engines", "Anzahl Motoren", "Nombre de moteurs"),
  consumption_lh: w("Verbruik", "Fuel consumption", "Verbrauch", "Consommation"),
  transmission: w("Overbrenging", "Transmission", "Antrieb", "Transmission"),
  cruising_speed_kmh: w("Kruissnelheid", "Cruising speed", "Reisegeschwindigkeit", "Vitesse de croisière"),
  max_speed_kmh: w("Topsnelheid", "Top speed", "Höchstgeschwindigkeit", "Vitesse maximale"),
  cruising_speed_kn: w("Kruissnelheid", "Cruising speed", "Reisegeschwindigkeit", "Vitesse de croisière"),
  max_speed_kn: w("Topsnelheid", "Top speed", "Höchstgeschwindigkeit", "Vitesse maximale"),
  engine_starter: w("Startsysteem", "Starter", "Starter", "Démarreur"),
  engine_type: w("Motortype", "Engine type", "Motortyp", "Type de moteur"),
  engine_manufacturer: w("Merk", "Make", "Marke", "Marque"),
  engine_model: w("Model", "Model", "Modell", "Modèle"),
  engine_year: w("Bouwjaar motor", "Engine year", "Baujahr Motor", "Année du moteur"),
  engine_cylinders: w("Cilinders", "Cylinders", "Zylinder", "Cylindres"),
  engine_power_hp: w("Vermogen", "Power", "Leistung", "Puissance"),
  engine_power_kw: w("Vermogen", "Power", "Leistung", "Puissance"),
  engine_hours: w("Draaiuren", "Engine hours", "Betriebsstunden", "Heures moteur"),
  engine_fuel: w("Brandstof", "Fuel", "Kraftstoff", "Carburant"),
  engine_consumption_rpm: w("Verbruik gemeten bij", "Consumption measured at", "Verbrauch gemessen bei", "Consommation mesurée à"),
  engine_cooling: w("Koeling", "Cooling", "Kühlung", "Refroidissement"),
  loa_m: w("Lengte over alles", "Length overall", "Länge über alles", "Longueur hors tout"),
  beam_m: w("Breedte", "Beam", "Breite", "Largeur"),
  draft_m: w("Diepgang", "Draft", "Tiefgang", "Tirant d’eau"),
};

const SECTIONS: Record<string, Words> = {
  basics: w("Basisgegevens", "Basic data", "Basisdaten", "Données de base"),
  dimensions: w("Afmetingen en besturing", "Dimensions and steering", "Abmessungen und Steuerung", "Dimensions et pilotage"),
  accommodation: w("Accommodatie", "Accommodation", "Unterkunft", "Aménagements"),
  pricing: w("Prijs en btw", "Price and VAT", "Preis und MwSt.", "Prix et TVA"),
  construction: w("Bouw en romp", "Construction and hull", "Bauweise und Rumpf", "Construction et coque"),
  tanks: w("Tanks", "Tanks", "Tanks", "Réservoirs"),
  drive: w("Aandrijving en prestaties", "Drive and performance", "Antrieb und Leistung", "Propulsion et performances"),
  engines: w("Motoren", "Engines", "Motoren", "Moteurs"),
  electrical: w("Elektra", "Electrical", "Elektrik", "Électricité"),
  rigging: w("Tuigage", "Rigging", "Rigg", "Gréement"),
  sails: w("Zeilen", "Sails", "Segel", "Voiles"),
  equipment_boat: w("Uitrusting romp", "Boat equipment", "Bootsausrüstung", "Équipement du bateau"),
  equipment_technics: w("Techniek", "Technical equipment", "Technische Ausrüstung", "Équipement technique"),
  equipment_custom: w("Overige uitrusting", "Other equipment", "Sonstige Ausrüstung", "Autres équipements"),
  equipment_interior: w("Keuken en interieur", "Galley and interior", "Pantry und Interieur", "Cuisine et intérieur"),
  equipment_deck: w("Dek", "Deck", "Deck", "Pont"),
  equipment_entertainment: w("Entertainment", "Entertainment", "Unterhaltung", "Divertissement"),
  equipment_navigation: w("Navigatie", "Navigation", "Navigation", "Navigation"),
  equipment_covers: w("Kappen en zeilwerk", "Covers", "Persenninge", "Tauds et capotes"),
  equipment_safety: w("Veiligheid", "Safety", "Sicherheit", "Sécurité"),
};

/** Company-internal or private fields that never appear on a public advert. */
const HIDDEN = new Set(["in_sales_harbour", "engine_serial_number", "public_reference", "commission", "commission_percent", "minimum_price", "internal_notes", "seller_name", "seller_email", "seller_phone", "consumption_at_cruise", "key_location", "owner_notes"]);

const UNITS: Record<string, Words> = {
  m: w("m", "m", "m", "m"), kg: w("kg", "kg", "kg", "kg"), l: w("liter", "L", "l", "L"), lh: w("l/u", "L/h", "l/h", "L/h"),
  kmh: w("km/u", "km/h", "km/h", "km/h"), kn: w("kn", "kn", "kn", "nœuds"), hp: w("pk", "hp", "PS", "ch"), kw: w("kW", "kW", "kW", "kW"),
  rpm: w("tpm", "rpm", "U/min", "tr/min"), hours: w("uur", "h", "Std.", "h"),
  m2: w("m²", "m²", "m²", "m²"), nm: w("NM", "nm", "sm", "NM"), ah: w("Ah", "Ah", "Ah", "Ah"),
};
const UNIT_SUFFIX = /_(m|cm|kg|l|lh|kmh|kn|knots|hp|kw|rpm)$/;

const yesNo = { true: w("Ja", "Yes", "Ja", "Oui"), false: w("Nee", "No", "Nein", "Non") };
const present = w("Aanwezig", "Present", "Vorhanden", "Présent");
/** Common Dutch equipment descriptions shown in the visitor's language (other free text stays as entered; same list as the brochure). */
const terms: Record<string, ReturnType<typeof w>> = {
  boiler: w("Boiler", "Water heater", "Warmwasserboiler", "Chauffe-eau"),
  "elektrische pomp": w("Elektrische pomp", "Electric pump", "Elektrische Pumpe", "Pompe électrique"),
  handbediend: w("Handbediend", "Manual", "Manuell", "Manuel"),
  elektrisch: w("Elektrisch", "Electric", "Elektrisch", "Électrique"),
  rvs: w("RVS", "Stainless steel", "Edelstahl", "Inox"),
  defect: w("Defect", "Defective", "Defekt", "Défectueux"),
  "3-pits gas": w("3-pits gas", "Three-burner gas", "3-flammiger Gaskocher", "Gaz 3 feux"),
  "gasbun niet recent gekeurd": w("Gasbun niet recent gekeurd", "Gas locker not recently inspected", "Gaskasten nicht kürzlich geprüft", "Coffre à gaz non contrôlé récemment"),
};

/** Removes legacy YachtShift section numbers like "(1.7)" and trailing unit tokens like "Headroom m". */
export function cleanLabel(label: string): string {
  return label.replace(/\s*\(\d+(?:\.\d+)*\)\s*$/u, "").replace(/\s+(m|cm|kg|l|lh|kmh|kn|hp|kw|rpm)$/i, "").trim();
}

const norm = (value: string) => value.trim().toLowerCase().replaceAll("_", "-");

/** Human label for a registry option value. */
export function optionLabel(value: string, locale: Locale, apiLabel?: Labels | null): string {
  const known = OPTIONS[norm(value)];
  const api = apiLabel?.[locale];
  // An API label that only echoes the raw key (e.g. "power-yacht") is not a translation.
  const isReal = (text?: string) => !!text && norm(text) !== norm(value);
  if (isReal(api)) return api as string;
  if (known) return pick(known, locale);
  if (isReal(apiLabel?.en)) return apiLabel!.en;
  return humanize(value);
}

export function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function vesselTypeLabel(type: string | null | undefined, locale: Locale): string {
  if (!type) return "";
  return VESSEL_TYPES[type] ? pick(VESSEL_TYPES[type], locale) : optionLabel(type, locale);
}

export function materialLabel(value: string | null | undefined, locale: Locale): string | undefined {
  return value ? optionLabel(value, locale) : undefined;
}

export function countryName(code: string, locale: Locale): string {
  try { return new Intl.DisplayNames([intlLocale[locale]], { type: "region" }).of(code.toUpperCase()) ?? code; } catch { return code; }
}

export function sectionLabel(section: SpecSectionInput, locale: Locale): string {
  const known = SECTIONS[section.section_key];
  if (known) return pick(known, locale);
  return cleanLabel(section.label_i18n[locale] ?? section.label_i18n.en ?? section.label_i18n.nl ?? humanize(section.section_key));
}

export function fieldLabel(field: Pick<SpecFieldInput, "field_key" | "label_i18n">, locale: Locale): string {
  // The API's own label for this language is the central, approved presentation; local words only fill gaps.
  if (field.label_i18n[locale]) return cleanLabel(field.label_i18n[locale]!);
  const known = FIELDS[field.field_key];
  if (known) return pick(known, locale);
  const api = (locale === "nl" ? undefined : field.label_i18n.en) ?? field.label_i18n.nl;
  return cleanLabel(api ?? humanize(field.field_key));
}

function number(value: number, locale: Locale, digits = 2) {
  return new Intl.NumberFormat(intlLocale[locale], { maximumFractionDigits: digits }).format(value);
}

/** Unit for a field: the API unit wins; otherwise only the unit encoded in the registry key. */
function unitFor(field: SpecFieldInput): string | null {
  if (field.unit) return field.unit;
  if (field.field_key === "engine_hours") return "hours";
  const match = field.field_key.match(UNIT_SUFFIX);
  return match ? (match[1] === "knots" ? "kn" : match[1]) : null;
}

function withUnit(value: number, unit: string | null, locale: Locale): string {
  if (!unit) return number(value, locale);
  if (unit === "cm") return `${number(value / 100, locale)} m`;
  const label = UNITS[unit.toLowerCase()];
  return `${number(value, locale)} ${label ? pick(label, locale) : unit}`;
}

/** Display value of one field, or null when it should be hidden. */
export function fieldValue(field: SpecFieldInput, locale: Locale): string | null {
  if (field.unknown || HIDDEN.has(field.field_key)) return null;
  const { value } = field;
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length)) return null;
  if (typeof value === "boolean") return pick(yesNo[String(value) as "true" | "false"], locale);
  if (field.type === "country" && typeof value === "string") return countryName(value, locale);
  // Years are never grouped ("1993", not "1.993").
  if (typeof value === "number" && /year|jaar/i.test(field.field_key)) return String(value);
  if (typeof value === "number") return withUnit(value, unitFor(field), locale);
  if (field.type === "single_select" && typeof value === "string") {
    const label = field.value_label_i18n && !Array.isArray(field.value_label_i18n) ? field.value_label_i18n : null;
    return optionLabel(value, locale, label);
  }
  if (Array.isArray(value)) {
    const labels = Array.isArray(field.value_label_i18n) ? field.value_label_i18n : [];
    return value.map((item, index) => typeof item === "string" ? optionLabel(item, locale, labels[index]) : String(item)).join(", ");
  }
  // Free-text values that match a Field Registry option come with server translations (e.g. Schroefas → Ligne d'arbre).
  if (typeof value === "string" && field.value_label_i18n && !Array.isArray(field.value_label_i18n)) return optionLabel(value, locale, field.value_label_i18n);
  if (typeof value === "string") return /^\d+(\.\d+)?$/.test(value) && unitFor(field) ? withUnit(Number(value), unitFor(field), locale) : value;
  return null;
}

/** Equipment sections store pairs: `<group>_item` (option) + `<group>_detail` (free text) per repeat instance. */
function checklistRows(section: SpecSectionInput, locale: Locale): SpecRow[] | null {
  const items = section.fields.filter(field => field.field_key.endsWith("_item"));
  if (!items.length) return null;
  const details = new Map(section.fields.filter(field => field.field_key.endsWith("_detail")).map(field => [field.repeat_instance_key, field]));
  return items.map(item => {
    const label = fieldValue(item, locale) ?? "";
    const detail = details.get(item.repeat_instance_key);
    const raw = detail && typeof detail.value === "string" ? detail.value.trim() : "";
    const text = raw ? (terms[raw.toLowerCase()] ? pick(terms[raw.toLowerCase()], locale) : raw) : pick(present, locale);
    return { key: item.repeat_instance_key ?? item.field_key, label, value: text };
  }).filter(row => row.label);
}

/** Approved per-language descriptions (dossier fields description_nl/en/de/fr) are shown as the advert text, not as specification rows. */
const DESCRIPTION_KEY = /^description_(nl|en|de|fr)$/;

/** The advert text in the page language: the approved description for that language, otherwise the advert's own description. */
export function localizedDescription(sections: SpecSectionInput[], locale: Locale, fallback: string | null | undefined): string | null {
  const value = findField(sections, "description_" + locale)?.value;
  return typeof value === "string" && value.trim() ? value.trim() : fallback?.trim() || null;
}

/** Readable specification groups for the public advert and the broker preview. */
export function presentSpecifications(sections: SpecSectionInput[], locale: Locale): SpecGroup[] {
  return sections.map(section => {
    const title = sectionLabel(section, locale);
    const checklist = checklistRows(section, locale);
    if (checklist) return { key: section.section_key, title, rows: checklist, instances: [], checklist: true };
    const byInstance = new Map<string | null, SpecFieldInput[]>();
    section.fields.filter(field => !DESCRIPTION_KEY.test(field.field_key)).forEach(field => byInstance.set(field.repeat_instance_key, [...(byInstance.get(field.repeat_instance_key) ?? []), field]));
    const toRows = (fields: SpecFieldInput[]) => fields.flatMap(field => {
      const value = fieldValue(field, locale);
      return value === null ? [] : [{ key: field.field_key + ":" + (field.repeat_instance_key ?? ""), label: fieldLabel(field, locale), value }];
    });
    const single = toRows(byInstance.get(null) ?? []);
    const repeated = [...byInstance].filter(([key]) => key !== null);
    const instanceName = section.section_key === "engines" ? { nl: "Motor", en: "Engine", de: "Motor", fr: "Moteur" }[locale] : title;
    const instances = repeated.map(([, fields], index) => ({ title: repeated.length > 1 || section.section_key === "engines" ? `${instanceName} ${index + 1}` : "", rows: toRows(fields) })).filter(item => item.rows.length);
    return { key: section.section_key, title, rows: single, instances, checklist: false };
  }).filter(group => group.rows.length || group.instances.length);
}

/** Finds one field anywhere in the specifications. */
export function findField(sections: SpecSectionInput[], key: string): SpecFieldInput | undefined {
  for (const section of sections) for (const field of section.fields) if (field.field_key === key) return field;
  return undefined;
}

export function fieldSum(sections: SpecSectionInput[], keys: string[]): number | null {
  let total = 0, found = false;
  for (const key of keys) {
    const value = findField(sections, key)?.value;
    if (typeof value === "number") { total += value; found = true; }
  }
  return found ? total : null;
}

