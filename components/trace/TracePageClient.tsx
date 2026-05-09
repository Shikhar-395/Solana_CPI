"use client";

import { ReactFlowProvider } from "@xyflow/react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { CpiFlow } from "@/components/trace/CpiFlow";
import { ErrorBanner } from "@/components/trace/ErrorBanner";
import { InspectorPanel } from "@/components/trace/InspectorPanel";
import { ReplayControls } from "@/components/trace/ReplayControls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { findExampleBySignature } from "@/lib/examples";
import { shortAddress } from "@/lib/programs";
import { formatLamports, formatUnixTime } from "@/lib/utils";
import { useTraceStore } from "@/store/use-trace-store";

export function TracePageClient() {
  const searchParams = useSearchParams();
  const signature = searchParams.get("sig") ?? "";
  const tree = useTraceStore((state) => state.tree);
  const loading = useTraceStore((state) => state.loading);
  const error = useTraceStore((state) => state.error);
  const rpcUrl = useTraceStore((state) => state.rpcUrl);
  const loadSignature = useTraceStore((state) => state.loadSignature);
  const [copied, setCopied] = useState(false);

  const example = useMemo(() => findExampleBySignature(signature), [signature]);

  useEffect(() => {
    if (signature) {
      void loadSignature(signature);
    }
  }, [loadSignature, signature]);

  async function copyShareUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set("sig", signature);
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <main className="flex h-screen min-h-[720px] flex-col overflow-hidden bg-background">
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-background/92 px-5 py-3 backdrop-blur">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/">
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Home
          </Link>
        </Button>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate font-semibold tracking-normal">CPI Trace</h1>
            {example ? <Badge variant="default">{example.label}</Badge> : null}
            {tree?.failed ? <Badge variant="destructive">failed</Badge> : null}
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
            {signature ? shortAddress(signature, 8) : "No signature selected"}
          </p>
        </div>

        {tree ? <ReplayControls tree={tree} /> : null}

        <Button
          variant="outline"
          size="sm"
          onClick={() => void copyShareUrl()}
          disabled={!signature}
        >
          {copied ? (
            <Check className="mr-2 h-4 w-4 text-emerald-300" aria-hidden="true" />
          ) : (
            <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
          )}
          Share
        </Button>

        <Button variant="outline" size="sm" asChild>
          <a
            href={`https://solscan.io/tx/${signature}`}
            target="_blank"
            rel="noreferrer"
          >
            <ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />
            Solscan
          </a>
        </Button>
      </header>

      {tree ? <ErrorBanner tree={tree} /> : null}

      {tree ? (
        <section className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px]">
          <div className="relative min-h-0 bg-background">
            <div className="absolute left-5 top-5 z-10 grid gap-2 rounded-lg border border-border bg-card/85 p-3 shadow-node backdrop-blur sm:grid-cols-4">
              <Stat label="Invocations" value={tree.stats.totalInvocations.toString()} />
              <Stat label="Max depth" value={tree.stats.maxDepth.toString()} />
              <Stat label="Fee" value={formatLamports(tree.feeLamports)} />
              <Stat
                label="Compute"
                value={tree.stats.totalComputeUnits.toLocaleString()}
              />
            </div>
            <ReactFlowProvider>
              <CpiFlow tree={tree} />
            </ReactFlowProvider>
          </div>
          <InspectorPanel tree={tree} />
        </section>
      ) : (
        <EmptyState
          loading={loading}
          error={error}
          signature={signature}
          rpcUrl={rpcUrl}
          retry={() => void loadSignature(signature)}
        />
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-[116px]">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 truncate font-mono text-sm font-semibold">{value}</div>
    </div>
  );
}

function EmptyState({
  loading,
  error,
  signature,
  rpcUrl,
  retry,
}: {
  loading: boolean;
  error: string | null;
  signature: string;
  rpcUrl: string | null;
  retry: () => void;
}) {
  return (
    <section className="flex flex-1 items-center justify-center px-5">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card/80 p-6 text-center shadow-node">
        {loading ? (
          <>
            <Loader2
              className="mx-auto h-8 w-8 animate-spin text-primary"
              aria-hidden="true"
            />
            <h2 className="mt-5 text-xl font-semibold tracking-normal">
              Fetching transaction
            </h2>
            <p className="mt-2 break-all font-mono text-xs text-muted-foreground">
              {signature}
            </p>
          </>
        ) : error ? (
          <>
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-red-500/10 text-red-300">
              !
            </div>
            <h2 className="mt-5 text-xl font-semibold tracking-normal">
              Transaction unavailable
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{error}</p>
            {rpcUrl ? (
              <p className="mt-3 break-all font-mono text-xs text-muted-foreground">
                RPC: {rpcUrl}
              </p>
            ) : null}
            <Button className="mt-5" variant="outline" onClick={retry}>
              <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-semibold tracking-normal">Open a trace</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Add a transaction signature with the <span className="font-mono">sig</span>{" "}
              query parameter.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

export function TraceMetaLine({
  slot,
  blockTime,
}: {
  slot?: number;
  blockTime?: number | null;
}) {
  return (
    <span>
      Slot {slot?.toLocaleString() ?? "unknown"} - {formatUnixTime(blockTime)}
    </span>
  );
}
