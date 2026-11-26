import { InteriorPage, serviceMetadata, serviceParams } from "../../components/localized-service-page";
type Props = {params: Promise<{slug: string}>};
export async function generateMetadata({params}: Props) { return serviceMetadata({params: serviceParams(params, "de")}); }
export default function Page({params}: Props) { return InteriorPage({params: serviceParams(params, "de")}); }
