import { redirect } from "next/navigation";
import type { SearchParams } from "../../marketplace";
export const metadata = {title:"Account aanmaken",robots:{index:false,follow:false}};
export default async function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const input = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) if (key !== "role") {
    if (Array.isArray(value)) value.forEach(item => query.append(key, item));
    else if (value) query.set(key, value);
  }
  redirect(`/nl/signup/${input.role === "seller" ? "seller" : "buyer"}${query.size ? "?" + query : ""}`);
}
