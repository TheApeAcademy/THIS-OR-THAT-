import { notFound } from "next/navigation";
import { getBracket } from "@/lib/actions/brackets";
import { BracketBoard } from "@/components/bracket/BracketBoard";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await getBracket(id);
  return { title: b ? `${b.title} · Bracket` : "Bracket" };
}

export default async function BracketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bracket = await getBracket(id);
  if (!bracket) notFound();
  return <BracketBoard bracket={bracket} />;
}
