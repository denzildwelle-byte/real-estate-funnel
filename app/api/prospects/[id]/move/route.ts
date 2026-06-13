import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdapter } from "@/lib/ghl/adapter";

export const dynamic = "force-dynamic";

const Body = z.object({ direction: z.enum(["next", "back"]) });

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "direction must be 'next' or 'back'" }, { status: 400 });
  }
  try {
    const result = await getAdapter().moveProspect(params.id, parsed.data.direction);
    return NextResponse.json(result);
  } catch (e: any) {
    console.error("move failed", e);
    return NextResponse.json({ error: e?.message ?? "Move failed" }, { status: 409 });
  }
}
