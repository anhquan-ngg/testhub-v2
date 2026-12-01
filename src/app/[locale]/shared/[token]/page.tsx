import { SharedQuestionSetView } from "@/components/question-generation/SharedQuestionSetView";

/** Public, token-gated, read-only question set; the backend returns 404 for any invalid link. */
export default async function SharedQuestionSetPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharedQuestionSetView token={token} />;
}
