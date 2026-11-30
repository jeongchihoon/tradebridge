import { HelpGuidePage } from "@/features/help/help-center";
export const metadata = { title: "Help" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HelpGuidePage id={id} />;
}
