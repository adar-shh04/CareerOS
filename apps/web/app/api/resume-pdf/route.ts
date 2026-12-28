import { NextResponse } from "next/server";

import { createResumePdf } from "@/lib/api";
import { getBffSession, handleBffError } from "@/lib/bff";

export async function POST(request: Request) {
  const { session, unauthorizedResponse } = await getBffSession();
  if (unauthorizedResponse) return unauthorizedResponse;

  try {
    const { latexSource } = (await request.json()) as { latexSource?: unknown };
    const pdf = await createResumePdf(
      session.token,
      session.workspace.id,
      latexSource,
    );
    return new NextResponse(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleBffError(error, "The PDF couldn't be made. Please try again.");
  }
}
