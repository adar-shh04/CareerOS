import { forward } from "@/lib/bff";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  return forward(
    `/job-search/keys/${encodeURIComponent(provider)}`,
    { method: "DELETE" },
    "The key could not be removed.",
  );
}
