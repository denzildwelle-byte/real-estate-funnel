import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdapter } from "@/lib/ghl/adapter";

export const dynamic = "force-dynamic";

// All fields optional (partial edit); at least one must be present.
const Body = z
  .object({
    name: z.string().trim().min(1, "Name cannot be empty"),
    propertyType: z.string().trim(),
    budget: z.number().nonnegative().nullable(),
    email: z.string().trim().email("Invalid email").or(z.literal("")),
    phone: z.string().trim(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, { message: "No fields to update" });

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  try {
    const prospect = await getAdapter().updateProspect(params.id, parsed.data);
    return NextResponse.json({ prospect });
  } catch (e: any) {
    console.error("update prospect failed", e);
    const notFound = /not found/i.test(e?.message ?? "");
    return NextResponse.json({ error: e?.message ?? "Update failed" }, { status: notFound ? 404 : 502 });
  }
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const prospect = await getAdapter().getProspect(params.id);
  if (!prospect) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ prospect });
}
