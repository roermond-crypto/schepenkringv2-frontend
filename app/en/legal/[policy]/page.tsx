import { LegalPage } from "../../../components/legal-page";
export const metadata = {robots:{index:false,follow:true}};
export default async function Page({params}: {params:Promise<{policy:string}>}) {return <LegalPage locale="en" policy={(await params).policy} />;}
