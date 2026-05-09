import { AlertTriangle } from "lucide-react";

import type { CPITreeResult } from "@/lib/parser";

export function ErrorBanner({ tree }: { tree: CPITreeResult }) {
  if (!tree.failed) return null;

  return (
    <div className="flex items-start gap-3 border-b border-red-400/20 bg-red-500/[0.12] px-5 py-3 text-red-100">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" aria-hidden="true" />
      <div className="min-w-0">
        <div className="font-semibold">Transaction failed</div>
        <div className="mt-1 break-words text-sm text-red-100/80">
          {tree.error?.message ?? "The runtime returned an error for this transaction."}
        </div>
      </div>
    </div>
  );
}
