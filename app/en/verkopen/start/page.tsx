import { SellerIntake } from "../../../components/seller-intake";
import { pwaBrandName } from "../../../navigation-brand";
export const metadata = {title:`Sell your boat | ${pwaBrandName}`,robots:{index:false,follow:false}};
export default function Page() {return <SellerIntake initialLocale="en" />;}
