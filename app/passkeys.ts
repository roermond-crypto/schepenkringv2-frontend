import { api, ApiError } from "./api-client";
import type { Locale, Translation } from "./i18n";
import { translate } from "./i18n";
import { pwaBrandName } from "./navigation-brand";

/** Native WebAuthn helpers shared by the MFA challenge page and the account-security passkey manager. */
const toBytes = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=")), char => char.charCodeAt(0));
const fromBytes = (buffer: ArrayBuffer | null | undefined) => buffer ? btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "";

export type Passkey = { id: string; name: string; transports: string[]; backed_up: boolean; created_at: string; last_used_at: string | null };
type Descriptor = { id: string; type: "public-key" };

export const passkeysSupported = () => typeof window !== "undefined" && "PublicKeyCredential" in window && !!navigator.credentials;

export const listPasskeys = (signal?: AbortSignal) => api<{ passkeys: Passkey[] }>("/auth/passkeys", { signal }).then(result => result.data.passkeys);

/** Re-authentication for passkey changes: the current password, or an 8-digit code e-mailed by requestStepUpCode(). */
export type StepUp = { password: string } | { email_code: string };
const stepUpBody = (proof: string | StepUp) => typeof proof === "string" ? { password: proof } : proof;

export const requestStepUpCode = () => api<{ status: string; digits: number; expires_in_minutes: number }>("/auth/step-up/email-code", { method: "POST", body: {} }).then(result => result.data);

export async function registerPasskey(proof: string | StepUp, name: string) {
  const { data } = await api<{ publicKey: { challenge: string; user: { id: string; name: string; displayName: string }; excludeCredentials: Descriptor[]; [key: string]: unknown } }>("/auth/passkeys/register/options", { method: "POST", body: { ...stepUpBody(proof), name: name || null } });
  const options = data.publicKey as unknown as PublicKeyCredentialCreationOptions & { challenge: string; user: { id: string; name: string; displayName: string }; excludeCredentials: Descriptor[] };
  const credential = await navigator.credentials.create({ publicKey: {
    ...options, challenge: toBytes(data.publicKey.challenge), user: { ...options.user, id: toBytes(data.publicKey.user.id) },
    excludeCredentials: data.publicKey.excludeCredentials.map(item => ({ ...item, id: toBytes(item.id) })),
  } }) as PublicKeyCredential | null;
  if (!credential) throw new DOMException("No credential", "NotAllowedError");
  const response = credential.response as AuthenticatorAttestationResponse;
  const result = await api<Passkey>("/auth/passkeys/register/verify", { method: "POST", body: {
    name: name || null, id: fromBytes(credential.rawId), client_data_json: fromBytes(response.clientDataJSON), attestation_object: fromBytes(response.attestationObject), transports: response.getTransports?.() ?? [],
  } });
  return result.data;
}

/** Asks for the user's own passkeys without limiting transports, so the browser offers this device and "use a phone or tablet" (QR / hybrid). */
export async function verifyWithPasskey() {
  const { data } = await api<{ publicKey: { challenge: string; rpId: string; timeout: number; userVerification: UserVerificationRequirement; allowCredentials: Descriptor[] } }>("/auth/passkeys/authenticate/options", { method: "POST", body: {} });
  const credential = await navigator.credentials.get({ publicKey: {
    challenge: toBytes(data.publicKey.challenge), rpId: data.publicKey.rpId, timeout: data.publicKey.timeout, userVerification: data.publicKey.userVerification,
    allowCredentials: data.publicKey.allowCredentials.map(item => ({ ...item, id: toBytes(item.id) })),
  } }) as PublicKeyCredential | null;
  if (!credential) throw new DOMException("No credential", "NotAllowedError");
  const response = credential.response as AuthenticatorAssertionResponse;
  await api("/auth/passkeys/authenticate/verify", { method: "POST", body: {
    id: fromBytes(credential.rawId), client_data_json: fromBytes(response.clientDataJSON), authenticator_data: fromBytes(response.authenticatorData), signature: fromBytes(response.signature),
  } });
}

export const removePasskey = (id: string, proof: string | StepUp) => api<{ removed: boolean }>(`/auth/passkeys/${id}`, { method: "DELETE", body: stepUpBody(proof) });

export const renamePasskey = (id: string, name: string) => api<Passkey>(`/auth/passkeys/${id}`, { method: "PATCH", body: { name } }).then(result => result.data);

/** Plain-language explanation for a failed passkey step (browser dialog cancelled, wrong site, nothing registered, ...). */
export function passkeyProblem(locale: Locale, failure: unknown, fallback: (failure: unknown) => string): string {
  const t = (text: Translation) => translate(locale, text);
  if (failure instanceof DOMException) {
    if (failure.name === "NotAllowedError" || failure.name === "AbortError") return t({ nl: "De passkey-aanvraag is geannuleerd of verlopen. Probeer het opnieuw en bevestig op je apparaat of telefoon.", en: "The passkey request was cancelled or timed out. Try again and confirm on your device or phone.", de: "Die Passkey-Anfrage wurde abgebrochen oder ist abgelaufen. Versuchen Sie es erneut und bestätigen Sie auf Ihrem Gerät oder Telefon.", fr: "La demande de passkey a été annulée ou a expiré. Réessayez et confirmez sur votre appareil ou téléphone." });
    if (failure.name === "InvalidStateError") return t({ nl: "Deze passkey is al geregistreerd op dit apparaat.", en: "This passkey is already registered on this device.", de: "Dieser Passkey ist auf diesem Gerät bereits registriert.", fr: "Cette passkey est déjà enregistrée sur cet appareil." });
    if (failure.name === "NotSupportedError" || failure.name === "SecurityError") return t({ nl: `Passkeys werken niet op dit adres of in deze browser. Gebruik de beveiligde website-URL van ${pwaBrandName}.`, en: `Passkeys do not work on this address or in this browser. Use the secure ${pwaBrandName} web address.`, de: `Passkeys funktionieren auf dieser Adresse oder in diesem Browser nicht. Verwenden Sie die sichere ${pwaBrandName}-Adresse.`, fr: `Les passkeys ne fonctionnent pas sur cette adresse ou dans ce navigateur. Utilisez l’adresse sécurisée de ${pwaBrandName}.` });
  }
  if (failure instanceof ApiError) {
    if (failure.code === "PASSKEY_NONE") return t({ nl: "Je hebt nog geen passkey op deze site. Gebruik je authenticator-app of herstelcode, en voeg daarna een passkey toe via Accountbeveiliging.", en: "You have no passkey on this site yet. Use your authenticator app or a recovery code, then add a passkey in Account security.", de: "Sie haben auf dieser Seite noch keinen Passkey. Verwenden Sie Ihre Authenticator-App oder einen Wiederherstellungscode und fügen Sie dann in der Kontosicherheit einen Passkey hinzu.", fr: "Vous n’avez pas encore de passkey sur ce site. Utilisez votre application ou un code de récupération, puis ajoutez une passkey dans la sécurité du compte." });
    if (failure.code === "PASSKEY_CHALLENGE") return t({ nl: "De passkey-aanvraag is verlopen. Start opnieuw.", en: "The passkey request expired. Start again.", de: "Die Passkey-Anfrage ist abgelaufen. Starten Sie erneut.", fr: "La demande de passkey a expiré. Recommencez." });
    if (failure.code === "PASSKEY_INVALID") return t({ nl: "Deze passkey kon niet worden geverifieerd. Probeer het opnieuw of gebruik een andere methode.", en: "This passkey could not be verified. Try again or use another method.", de: "Dieser Passkey konnte nicht verifiziert werden. Versuchen Sie es erneut oder verwenden Sie eine andere Methode.", fr: "Cette passkey n’a pas pu être vérifiée. Réessayez ou utilisez une autre méthode." });
    if (failure.code === "PASSKEY_ORIGIN") return t({ nl: "Passkeys zijn niet beschikbaar op dit webadres.", en: "Passkeys are not available on this web address.", de: "Passkeys sind unter dieser Webadresse nicht verfügbar.", fr: "Les passkeys ne sont pas disponibles à cette adresse." });
    if (failure.code === "PASSKEY_EXISTS") return t({ nl: "Deze passkey is al geregistreerd.", en: "This passkey is already registered.", de: "Dieser Passkey ist bereits registriert.", fr: "Cette passkey est déjà enregistrée." });
    if (failure.code === "EMAIL_CODE_INVALID") return t({ nl: "De code uit de e-mail klopt niet of is verlopen. Vraag een nieuwe code aan.", en: "The code from the email is wrong or has expired. Request a new code.", de: "Der Code aus der E-Mail ist falsch oder abgelaufen. Fordern Sie einen neuen Code an.", fr: "Le code reçu par e-mail est incorrect ou a expiré. Demandez un nouveau code." });
    if (failure.code === "LAST_REQUIRED_FACTOR") return t({ nl: "Je rol vereist een tweede stap. Voeg eerst een andere passkey toe voordat je deze verwijdert.", en: "Your role requires a second step. Add another passkey before removing this one.", de: "Ihre Rolle erfordert einen zweiten Schritt. Fügen Sie zuerst einen anderen Passkey hinzu, bevor Sie diesen entfernen.", fr: "Votre rôle exige une seconde étape. Ajoutez d’abord une autre passkey avant de supprimer celle-ci." });
    if (failure.code === "PASSWORD_SIGN_IN_REQUIRED") return t({ nl: "Medewerkers loggen in met hun wachtwoord. Log uit en log opnieuw in met je wachtwoord.", en: "Staff sign in with their password. Sign out and sign in again with your password.", de: "Mitarbeitende melden sich mit ihrem Passwort an. Melden Sie sich ab und mit Ihrem Passwort erneut an.", fr: "Le personnel se connecte avec son mot de passe. Déconnectez-vous et reconnectez-vous avec votre mot de passe." });
    if (failure.code === "MFA_METHOD_NOT_PERMITTED") return t({ nl: "Je rol vereist een passkey als tweede stap.", en: "Your role requires a passkey as second step.", de: "Ihre Rolle erfordert einen Passkey als zweiten Schritt.", fr: "Votre rôle exige une passkey comme seconde étape." });
    if (failure.code === "PASSWORD_REQUIRED") return t({ nl: "Het wachtwoord klopt niet.", en: "The password is incorrect.", de: "Das Passwort ist falsch.", fr: "Le mot de passe est incorrect." });
  }
  return fallback(failure);
}
