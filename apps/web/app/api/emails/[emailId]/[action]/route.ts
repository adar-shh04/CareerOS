import type { ConfirmEmailInput } from "@repo/types";
import { NextResponse } from "next/server";

import { forward } from "@/lib/bff";

interface RouteParams {
  params: Promise<{ emailId: string; action: string }>;
}

export async function POST(request: Request, { params }: RouteParams) {
  const { emailId, action } = await params;
  if (!["confirm", "dismiss", "undo"].includes(action)) {
    return NextResponse.json({ message: "Not found.", statusCode: 404 }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as ConfirmEmailInput;
  return forward(`/emails/${encodeURIComponent(emailId)}/${action}`, {
    method: "POST",
    ...(action === "confirm"
      ? {
          body: {
            applicationId: body.applicationId,
            company: body.company,
            role: body.role,
          },
        }
      : {}),
  });
}
