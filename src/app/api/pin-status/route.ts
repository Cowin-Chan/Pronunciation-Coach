import { NextRequest, NextResponse } from "next/server";
import { isPinRequired, verifyPin } from "@/lib/pin";

export async function GET() {
  return NextResponse.json(
    {
      required: isPinRequired(),
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(request: NextRequest) {
  if (!isPinRequired()) {
    return NextResponse.json({ valid: true, required: false });
  }

  try {
    const body = (await request.json()) as { pin?: string };
    const valid = verifyPin(body?.pin);

    if (!valid) {
      return NextResponse.json(
        { valid: false, error: "Incorrect PIN. Please try again." },
        { status: 401 }
      );
    }

    return NextResponse.json({ valid: true, required: true });
  } catch {
    return NextResponse.json(
      { valid: false, error: "Invalid request body." },
      { status: 400 }
    );
  }
}
