"use client";

import { usePathname } from "next/navigation";
import { isUiLocale, type Locale } from "../i18n";
import { useLocale } from "./locale-context";

/** CMS interface copy, written in Dutch first: Dutch → [English, German, French]. */
const copy: Record<string, [string, string, string]> = {
  "Tekst bovenaan de pagina": ["Text at the top of the page", "Text oben auf der Seite", "Texte en haut de la page"],
  "Hoofdfoto": ["Main photo", "Hauptfoto", "Photo principale"],
  "Sectie": ["Section", "Abschnitt", "Section"],
  "Kies een afbeelding of upload een nieuwe": ["Choose an image or upload a new one", "Wählen Sie ein Bild oder laden Sie ein neues hoch", "Choisissez une image ou importez-en une nouvelle"],
  "Afbeelding klaar. Kies hieronder het formaat.": ["Image ready. Choose the size below.", "Bild bereit. Wählen Sie unten das Format.", "Image prête. Choisissez le format ci-dessous."],
  "De afbeelding wordt nog verwerkt. Probeer het later opnieuw of open de Media Studio.": ["The image is still being processed. Try again later or open the Media Studio.", "Das Bild wird noch verarbeitet. Versuchen Sie es später erneut oder öffnen Sie das Media Studio.", "L’image est encore en traitement. Réessayez plus tard ou ouvrez le Media Studio."],
  "Bestand controleren…": ["Checking file…", "Datei wird geprüft…", "Vérification du fichier…"],
  "Bestand ontvangen. Controleren en verwerken gebeurt op de achtergrond; de afbeelding verschijnt hier zodra ze klaar is.": ["File received. Checking and processing run in the background; the image appears here once it is ready.", "Datei empfangen. Prüfung und Verarbeitung laufen im Hintergrund; das Bild erscheint hier, sobald es bereit ist.", "Fichier reçu. La vérification et le traitement se font en arrière-plan ; l’image apparaît ici dès qu’elle est prête."],
  "Nieuwe foto uploaden (JPEG, PNG of WebP, max. 20 MB)": ["Upload a new photo (JPEG, PNG or WebP, max. 20 MB)", "Neues Foto hochladen (JPEG, PNG oder WebP, max. 20 MB)", "Importer une nouvelle photo (JPEG, PNG ou WebP, 20 Mo max.)"],
  "Uploadvoortgang": ["Upload progress", "Upload-Fortschritt", "Progression de l’import"],
  "Bijsnijden of een nieuw formaat maken in de Media Studio": ["Crop or create a new size in the Media Studio", "Im Media Studio zuschneiden oder ein neues Format erstellen", "Recadrer ou créer un nouveau format dans le Media Studio"],
  "Vul eerst een paginakop in.": ["Enter a page heading first.", "Geben Sie zuerst eine Seitenüberschrift ein.", "Saisissez d’abord un titre de page."],
  "Concept opslaan…": ["Saving draft…", "Entwurf wird gespeichert…", "Enregistrement du brouillon…"],
  "Concept opgeslagen. De live pagina is niet gewijzigd.": ["Draft saved. The live page is unchanged.", "Entwurf gespeichert. Die Live-Seite ist unverändert.", "Brouillon enregistré. La page en ligne n’a pas changé."],
  "Gearchiveerd": ["Archived", "Archiviert", "Archivé"],
  "Live versie bijgewerkt": ["Live version updated", "Live-Version aktualisiert", "Version en ligne mise à jour"],
  "Concept ingediend voor review. De live pagina is niet gewijzigd.": ["Draft submitted for review. The live page is unchanged.", "Entwurf zur Prüfung eingereicht. Die Live-Seite ist unverändert.", "Brouillon soumis pour relecture. La page en ligne n’a pas changé."],
  "Keuzes toegepast op concept.": ["Choices applied to the draft.", "Auswahl auf den Entwurf angewendet.", "Choix appliqués au brouillon."],
  "Laatste versie laden": ["Load latest version", "Neueste Version laden", "Charger la dernière version"],
  "Laatste versie laden en lokale wijzigingen weggooien?": ["Load the latest version and discard local changes?", "Neueste Version laden und lokale Änderungen verwerfen?", "Charger la dernière version et abandonner les modifications locales ?"],
  "Sluiten": ["Close", "Schließen", "Fermer"],
  "Concept laden…": ["Loading draft…", "Entwurf wird geladen…", "Chargement du brouillon…"],
  "Nieuw item": ["New item", "Neues Element", "Nouvel élément"],
  "Gepubliceerd": ["Published", "Veröffentlicht", "Publié"],
  "Geen live vertaling": ["No live translation", "Keine Live-Übersetzung", "Pas de traduction en ligne"],
  "Er is nog geen concept voor deze taal. De website behoudt haar bestaande inhoud.": ["There is no draft for this language yet. The website keeps its existing content.", "Für diese Sprache gibt es noch keinen Entwurf. Die Website behält ihre bestehenden Inhalte.", "Aucun brouillon pour cette langue. Le site conserve son contenu actuel."],
  "Type": ["Type", "Typ", "Type"], "Pagina": ["Page", "Seite", "Page"], "Blok": ["Block", "Block", "Bloc"], "Route": ["Address (URL)", "Adresse (URL)", "Adresse (URL)"], "Sleutel": ["Key", "Schlüssel", "Clé"],
  "Kies hoofdfoto": ["Choose main photo", "Hauptfoto wählen", "Choisir la photo principale"],
  "Nieuwe variant geselecteerd": ["New crop selected", "Neuer Ausschnitt gewählt", "Nouveau recadrage sélectionné"],
  "CMS-afbeelding geselecteerd": ["Library image selected", "Bibliotheksbild gewählt", "Image de la médiathèque sélectionnée"],
  "Bestaande sitefoto": ["Current site photo", "Aktuelles Website-Foto", "Photo actuelle du site"],
  "Secties": ["Sections", "Abschnitte", "Sections"],
  "Reden van wijziging": ["Reason for change", "Änderungsgrund", "Motif de la modification"],
  "Concept opslaan": ["Save draft", "Entwurf speichern", "Enregistrer le brouillon"],
  "Concept bekijken": ["Preview", "Vorschau", "Aperçu"],
  "Indienen voor review": ["Submit for review", "Zur Prüfung einreichen", "Soumettre pour relecture"],
  "Publiceren": ["Publish", "Veröffentlichen", "Publier"],
  "Geschiedenis": ["Version history", "Versionsverlauf", "Historique des versions"],
  "Archiveren": ["Archive", "Archivieren", "Archiver"],
  "Annuleren": ["Cancel", "Abbrechen", "Annuler"],
  "Niet opgeslagen wijzigingen": ["Unsaved changes", "Nicht gespeicherte Änderungen", "Modifications non enregistrées"],
  "Bekijken": ["View", "Ansehen", "Voir"],
  "Alleen eerder gepubliceerde versies kunnen worden teruggezet": ["Only previously published versions can be restored", "Nur zuvor veröffentlichte Versionen können wiederhergestellt werden", "Seules les versions déjà publiées peuvent être restaurées"],
  "Terugzetten indien eerder live": ["Restore (if previously live)", "Wiederherstellen (falls zuvor live)", "Restaurer (si déjà en ligne)"],
  "Vorige": ["Previous", "Zurück", "Précédent"], "Volgende": ["Next", "Weiter", "Suivant"],
  "Privévoorbeeld": ["Private preview", "Private Vorschau", "Aperçu privé"],
  "Voorbeeld sluiten": ["Close preview", "Vorschau schließen", "Fermer l’aperçu"],
  "Op de website openen": ["Open on the website", "Auf der Website öffnen", "Ouvrir sur le site"],
  "Deze versie publiceren?": ["Publish this version?", "Diese Version veröffentlichen?", "Publier cette version ?"],
  "Deze eerder gepubliceerde versie weer live zetten?": ["Put this previously published version live again?", "Diese zuvor veröffentlichte Version wieder live schalten?", "Remettre en ligne cette version déjà publiée ?"],
  "Dit item archiveren en eventuele live versies verwijderen?": ["Archive this item and remove any live versions?", "Dieses Element archivieren und Live-Versionen entfernen?", "Archiver cet élément et retirer les versions en ligne ?"],
  "Niet opgeslagen wijzigingen weggooien?": ["Discard unsaved changes?", "Nicht gespeicherte Änderungen verwerfen?", "Abandonner les modifications non enregistrées ?"],
  "Paginakop": ["Page heading", "Seitenüberschrift", "Titre de la page"], "Introductie": ["Introduction", "Einleitung", "Introduction"],
  "Hoofdknop": ["Main button", "Hauptschaltfläche", "Bouton principal"], "Link van de hoofdknop": ["Main button link", "Link der Hauptschaltfläche", "Lien du bouton principal"],
  "Sectiekop": ["Section heading", "Abschnittsüberschrift", "Titre de section"], "Sectietekst": ["Section text", "Abschnittstext", "Texte de section"],
  "SEO-titel": ["Search title (SEO)", "Suchtitel (SEO)", "Titre de recherche (SEO)"], "SEO-beschrijving": ["Search description (SEO)", "Suchbeschreibung (SEO)", "Description de recherche (SEO)"],
  "Je hebt geen toegang tot de inhoudswerkruimte.": ["You do not have access to the content workspace.", "Sie haben keinen Zugriff auf den Inhaltsbereich.", "Vous n’avez pas accès à l’espace contenu."],
  "Inhoud": ["Content", "Inhalte", "Contenu"], "Inhoud & marketing": ["Content & marketing", "Inhalte & Marketing", "Contenu et marketing"],
  "Nieuw inhoudsitem": ["New content item", "Neues Inhaltselement", "Nouveau contenu"],
  "Inhoud beheren": ["Manage content", "Inhalte verwalten", "Gérer le contenu"],
  "Beheer pagina’s, blokken, vertalingen en versiegeschiedenis.": ["Manage pages, blocks, translations and version history.", "Seiten, Blöcke, Übersetzungen und Versionsverlauf verwalten.", "Gérez les pages, blocs, traductions et l’historique des versions."],
  "Media Studio openen": ["Open Media Studio", "Medienstudio öffnen", "Ouvrir le Media Studio"],
  "Weergave": ["Show", "Anzeigen", "Afficher"], "Pagina’s": ["Pages", "Seiten", "Pages"], "Blokken": ["Blocks", "Blöcke", "Blocs"],
  "Status": ["Status", "Status", "Statut"], "Actief": ["Active", "Aktiv", "Actif"],
  "Bewerktaal": ["Editing language", "Bearbeitungssprache", "Langue d’édition"], "Zoeken": ["Search", "Suchen", "Rechercher"],
  "Zoek een pagina of blok…": ["Search pages or blocks…", "Seiten oder Blöcke suchen…", "Rechercher des pages ou blocs…"],
  "Inhoud laden…": ["Loading content…", "Inhalte werden geladen…", "Chargement du contenu…"], "Geen resultaten.": ["No results.", "Keine Ergebnisse.", "Aucun résultat."],
  "versie": ["version", "Version", "version"], "Bewerken": ["Edit", "Bearbeiten", "Modifier"],
  "Live op de website": ["Live on the website", "Live auf der Website", "En ligne sur le site"], "Alleen concept": ["Draft only", "Nur Entwurf", "Brouillon uniquement"],
  "Platform": ["Platform", "Plattform", "Plateforme"], "Organisatie": ["Organisation", "Organisation", "Organisation"], "Locatie": ["Location", "Standort", "Site"],
  "Alinea": ["Paragraph", "Absatz", "Paragraphe"],
  "Kop": ["Heading", "Überschrift", "Titre"],
  "Subkop": ["Subheading", "Unterüberschrift", "Sous-titre"],
  "Vet": ["Bold", "Fett", "Gras"],
  "Cursief": ["Italic", "Kursiv", "Italique"],
  "Opsomming": ["Bullet list", "Aufzählung", "Liste à puces"],
  "Genummerde lijst": ["Numbered list", "Nummerierte Liste", "Liste numérotée"],
  "Link": ["Link", "Link", "Lien"],
  "Link verwijderen": ["Remove link", "Link entfernen", "Supprimer le lien"],
  "Webadres of interne link (https://…, mailto:… of /pagina)": ["Web address or internal link (https://…, mailto:… or /page)", "Webadresse oder interner Link (https://…, mailto:… oder /seite)", "Adresse web ou lien interne (https://…, mailto:… ou /page)"],
  "Dit adres is niet toegestaan.": ["This address is not allowed.", "Diese Adresse ist nicht erlaubt.", "Cette adresse n’est pas autorisée."],
  "Verbeteren met AI": ["Improve with AI", "Mit KI verbessern", "Améliorer avec l’IA"],
  "AI verbetert de tekst…": ["AI is improving the text…", "KI verbessert den Text…", "L’IA améliore le texte…"],
  "AI-voorstel controleren": ["Review the AI suggestion", "KI-Vorschlag prüfen", "Vérifier la suggestion de l’IA"],
  "Origineel": ["Original", "Original", "Original"],
  "Voorstel": ["Suggestion", "Vorschlag", "Suggestion"],
  "Voorstel overnemen": ["Accept suggestion", "Vorschlag übernehmen", "Accepter la suggestion"],
  "Voorstel afwijzen": ["Reject suggestion", "Vorschlag ablehnen", "Rejeter la suggestion"],
  "Voorstel overgenomen in het concept. Sla het concept op om het te bewaren.": ["Suggestion applied to the draft. Save the draft to keep it.", "Vorschlag in den Entwurf übernommen. Speichern Sie den Entwurf, um ihn zu behalten.", "Suggestion appliquée au brouillon. Enregistrez le brouillon pour la conserver."],
  "Voorstel afgewezen. De tekst is ongewijzigd.": ["Suggestion rejected. The text is unchanged.", "Vorschlag abgelehnt. Der Text ist unverändert.", "Suggestion rejetée. Le texte est inchangé."],
  "Opmaak": ["Formatting", "Formatierung", "Mise en forme"],
};

const index: Record<Locale, number> = { nl: -1, en: 0, de: 1, fr: 2 };

/** UI language for CMS screens: the URL segment on public pages, otherwise the workspace language. */
export function useCmsLocale(): Locale {
  const segment = usePathname()?.split("/")[1];
  const workspace = useLocale();
  return isUiLocale(segment) ? segment : workspace;
}

/** Returns `c("Dutch text")` → text in the current interface language (falls back to Dutch for unknown strings). */
export function useCmsCopy() {
  const locale = useCmsLocale();
  return (nl: string) => locale === "nl" ? nl : copy[nl]?.[index[locale]] ?? nl;
}
