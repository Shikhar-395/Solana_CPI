import { Suspense } from "react";

import { TracePageClient } from "@/components/trace/TracePageClient";

export default function TracePage() {
  return (
    <Suspense
      fallback={
        <main className="flex h-screen items-center justify-center bg-background text-foreground">
          Loading CPI Trace
        </main>
      }
    >
      <TracePageClient />
    </Suspense>
  );
}
