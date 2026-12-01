import { authFormRoute } from "../../components/auth-form-route";

const route = authFormRoute("reset", { nl: "Wachtwoord herstellen", en: "Reset password", de: "Passwort zurücksetzen", fr: "Réinitialiser le mot de passe" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
