"use client";

import { ArrowRight, Boxes, Code2, Loader2, Search } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EXAMPLE_TRANSACTIONS } from "@/lib/examples";

export default function HomePage() {
  const router = useRouter();
  const [signature, setSignature] = useState("");
  const [pendingSignature, setPendingSignature] = useState<string | null>(null);
  const cleanSignature = useMemo(() => signature.trim(), [signature]);

  function analyze(nextSignature: string) {
    const value = nextSignature.trim();
    if (!value) return;
    setPendingSignature(value);
    router.push(`/trace?sig=${encodeURIComponent(value)}`);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    analyze(cleanSignature);
  }

  return (
    <main className="min-h-screen overflow-hidden">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-6 sm:px-8">
        <nav className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-primary/30 bg-primary/15 shadow-glow">
              <Boxes className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-normal">CPI Trace</p>
              <p className="text-xs text-muted-foreground">Solana CPI debugger</p>
            </div>
          </div>
          <Badge variant="default" className="hidden sm:inline-flex">
            Frontier build
          </Badge>
        </nav>

        <div className="grid flex-1 items-center gap-8 py-12 lg:grid-cols-[1.02fr_0.98fr]">
          <div className="space-y-8">
            <div className="space-y-5">
              <Badge variant="outline" className="border-primary/25 bg-primary/10 text-primary">
                Superteam Nepal hackathon
              </Badge>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-5xl font-semibold tracking-normal text-balance sm:text-7xl">
                  CPI Trace
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
                  Paste a Solana transaction signature and replay the exact CPI call
                  path with logs, balance deltas, compute usage, and failure context.
                </p>
              </div>
            </div>

            <form
              onSubmit={onSubmit}
              className="rounded-lg border border-border bg-card/80 p-3 shadow-node backdrop-blur"
            >
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={signature}
                    onChange={(event) => setSignature(event.target.value)}
                    placeholder="Transaction signature"
                    className="pl-9 font-mono"
                    autoComplete="off"
                  />
                </div>
                <Button type="submit" disabled={!cleanSignature || Boolean(pendingSignature)}>
                  {pendingSignature ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="mr-2 h-4 w-4" aria-hidden="true" />
                  )}
                  Analyze
                </Button>
              </div>
            </form>

            <div className="grid gap-3 sm:grid-cols-2">
              {EXAMPLE_TRANSACTIONS.map((example) => (
                <button
                  key={example.signature}
                  type="button"
                  onClick={() => analyze(example.signature)}
                  className="group rounded-lg border border-border bg-card/55 p-4 text-left transition hover:border-primary/40 hover:bg-card"
                >
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="font-medium text-foreground">{example.label}</span>
                    <ArrowRight
                      className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm leading-6 text-muted-foreground">
                    {example.description}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="trace-grid hidden min-h-[560px] rounded-lg border border-border bg-card/60 p-5 shadow-node lg:block">
            <div className="flex h-full flex-col justify-between rounded-md border border-primary/20 bg-background/70 p-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Code2 className="h-5 w-5 text-solana-green" aria-hidden="true" />
                  <span className="text-sm font-medium text-muted-foreground">
                    Runtime call stack
                  </span>
                </div>
                {["Jupiter v6", "Raydium CLMM", "SPL Token", "System"].map(
                  (label, index) => (
                    <div
                      key={label}
                      className="rounded-md border border-border bg-card/80 p-4"
                      style={{ marginLeft: index * 28 }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm">{label}</span>
                        <span className="text-xs text-emerald-300">success</span>
                      </div>
                      <div className="mt-3 h-1.5 rounded-full bg-muted">
                        <div
                          className="h-1.5 rounded-full bg-primary"
                          style={{ width: `${82 - index * 14}%` }}
                        />
                      </div>
                    </div>
                  ),
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {["Logs", "Diffs", "Compute"].map((label) => (
                  <div
                    key={label}
                    className="rounded-md border border-border bg-card/75 p-3 text-center text-sm text-muted-foreground"
                  >
                    {label}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
