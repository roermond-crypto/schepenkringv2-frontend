import { authFormRoute } from "../../../components/auth-form-route";

const route = authFormRoute("register", { nl: "Kopersaccount aanmaken", en: "Create a buyer account", de: "Käuferkonto erstellen", fr: "Créer un compte acheteur" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
