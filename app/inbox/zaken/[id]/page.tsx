import { notFound, redirect } from "next/navigation";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/i.test(id)) notFound();
  redirect(`/nl/dashboard/messages?case_id=${id}`);
}
