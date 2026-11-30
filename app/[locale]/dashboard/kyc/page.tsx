import { ParticipantKyc } from "../../../components/participant-kyc";
import { workspaceLocale, type LocaleParams } from "../../../locale-route";

export default async function KycPage({ params }: LocaleParams) {
  return <ParticipantKyc locale={await workspaceLocale(params)} />;
}
