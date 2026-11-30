import PasskeysPage, { metadata } from "../../../../account/security/passkeys/page";
import { routeLocale, type LocaleParams } from "../../../../locale-route";

export { metadata };

export default async function Page({ params }: LocaleParams) {
  await routeLocale(params, ["nl"]);
  return <PasskeysPage />;
}
