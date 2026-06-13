import { getAdapter } from "@/lib/ghl/adapter";
import { isGhlConfigured } from "@/lib/ghl/config";
import FunnelBoard from "@/components/FunnelBoard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const view = await getAdapter().getPipeline();
  const usingMock = !isGhlConfigured();

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Real Estate Sales Funnel
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Track and manage prospects through the sales pipeline
        </p>
        {usingMock && (
          <p className="mt-2 inline-block rounded-md bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
            Demo data — connect GoHighLevel in <code>.env.local</code> to go live.
          </p>
        )}
      </header>

      <FunnelBoard initialView={view} />
    </main>
  );
}
