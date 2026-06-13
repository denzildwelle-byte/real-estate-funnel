import { NextResponse } from "next/server";
import { getAdapter } from "@/lib/ghl/adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const view = await getAdapter().getPipeline();
    return NextResponse.json(view);
  } catch (e) {
    console.error("GET /api/pipeline failed", e);
    return NextResponse.json({ error: "Failed to load pipeline" }, { status: 502 });
  }
}
