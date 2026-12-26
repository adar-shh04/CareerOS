import { NextResponse } from "next/server";

import { moveApplication } from "@/lib/api";
import { getBffSession, handleBffError } from "@/lib/bff";

interface RouteParams {
  params: Promise<{ applicationId: string }>;
}

export async function POST(request: Request, { params }: RouteParams) {
  const { session, unauthorizedResponse } = await getBffSession();
  if (unauthorizedResponse) return unauthorizedResponse;

  const { applicationId } = await params;

  try {
    const body = (await request.json().catch(() => ({}))) as {
      status?: string;
      beforeId?: string | null;
    };
    const app = await moveApplication(
      session.token,
      session.workspace.id,
      applicationId,
      { status: body.status, beforeId: body.beforeId ?? null },
    );
    return NextResponse.json(app);
  } catch (error) {
    return handleBffError(error, "Failed to move application.");
  }
}
