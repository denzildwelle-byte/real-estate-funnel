import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdapter } from "@/lib/ghl/adapter";

export const dynamic = "force-dynamic";

const Body = z.object({
  name: z.string().trim().min(1, "Name is required"),
  propertyType: z.string().trim().default(""),
  budget: z.number().nonnegative().nullable().default(null),
  email: z.string().trim().email("Invalid email").or(z.literal("")).default(""),
  phone: z.string().trim().default(""),
  stageId: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  try {
    const prospect = await getAdapter().createProspect(parsed.data);
    return NextResponse.json({ prospect }, { status: 201 });
  } catch (e: any) {
    console.error("create prospect failed", e);
    return NextResponse.json({ error: e?.message ?? "Create failed" }, { status: 502 });
  }
}
