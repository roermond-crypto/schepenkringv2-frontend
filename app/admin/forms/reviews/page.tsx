import { KycReviews } from "../../../components/kyc-reviews";
import { AdminModule } from "../../../components/admin-module";

export default function ReviewsPage() {
  return <AdminModule title="KYC reviews" description="Review buyer and seller submissions and record verification decisions.">
    <KycReviews />
  </AdminModule>;
}
