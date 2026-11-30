import { SellerQuickStart } from "../../../components/seller-quick-start";
import { pwaBrandName } from "../../../navigation-brand";

export const metadata = { title: `Je boot verkopen | ${pwaBrandName}`, robots: { index: false, follow: false } };
export default function SellerStartPage() { return <SellerQuickStart />; }
