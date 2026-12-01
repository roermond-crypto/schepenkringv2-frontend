import { authFormRoute } from "../../../components/auth-form-route";

const route = authFormRoute("invite", { nl: "Uitnodiging accepteren", en: "Accept invitation", de: "Einladung annehmen", fr: "Accepter l’invitation" });
export const generateMetadata = route.generateMetadata;
export default route.Page;
