"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, FileText, GitCompareArrows } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { shortAddress } from "@/lib/programs";
import type { AccountDiff, CPILogEntry, CPITreeResult } from "@/lib/parser";
import { cn } from "@/lib/utils";
import { useTraceStore, type InspectorTab } from "@/store/use-trace-store";

export function InspectorPanel({ tree }: { tree: CPITreeResult }) {
  const selectedNodeId = useTraceStore((state) => state.selectedNodeId);
  const activeTab = useTraceStore((state) => state.activeTab);
  const setActiveTab = useTraceStore((state) => state.setActiveTab);
  const selectedNode =
    tree.nodes.find((node) => node.id === selectedNodeId) ?? tree.nodes[0];

  return (
    <aside className="flex h-full min-h-0 flex-col border-l border-border bg-card/70">
      <div className="border-b border-border p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Selected CPI
            </p>
            <h2 className="mt-2 truncate text-xl font-semibold tracking-normal">
              {selectedNode?.programLabel ?? "No invocation"}
            </h2>
            <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
              {selectedNode?.programId ?? "Select a node"}
            </p>
          </div>
          {selectedNode ? (
            <Badge
              variant={
                selectedNode.status === "failed"
                  ? "destructive"
                  : selectedNode.status === "success"
                    ? "success"
                    : "warning"
              }
            >
              {selectedNode.status}
            </Badge>
          ) : null}
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as InspectorTab)}
        className="flex min-h-0 flex-1 flex-col p-5"
      >
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="logs" className="gap-2">
            <FileText className="h-4 w-4" aria-hidden="true" />
            Logs
          </TabsTrigger>
          <TabsTrigger value="diffs" className="gap-2">
            <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
            Diffs
          </TabsTrigger>
          <TabsTrigger value="compute" className="gap-2">
            <Activity className="h-4 w-4" aria-hidden="true" />
            Compute
          </TabsTrigger>
        </TabsList>

        <TabsContent value="logs" className="min-h-0 flex-1 overflow-hidden">
          <LogList logs={selectedNode?.logs.length ? selectedNode.logs : tree.logs} />
        </TabsContent>
        <TabsContent value="diffs" className="min-h-0 flex-1 overflow-hidden">
          <DiffTable diffs={tree.accountDiffs} />
        </TabsContent>
        <TabsContent value="compute" className="min-h-0 flex-1 overflow-hidden">
          <ComputeChart tree={tree} />
        </TabsContent>
      </Tabs>
    </aside>
  );
}

function LogList({ logs }: { logs: CPILogEntry[] }) {
  if (!logs.length) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg border border-border bg-background/50 text-sm text-muted-foreground">
        No logs available
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto rounded-lg border border-border bg-background/60 p-3">
      <div className="space-y-2">
        {logs.map((log) => (
          <div
            key={`${log.index}:${log.message}`}
            className={cn(
              "rounded-md border px-3 py-2 font-mono text-xs leading-5",
              logClass(log),
            )}
          >
            <span className="mr-2 text-muted-foreground">#{log.index}</span>
            {log.message}
          </div>
        ))}
      </div>
    </div>
  );
}

function DiffTable({ diffs }: { diffs: AccountDiff[] }) {
  if (!diffs.length) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg border border-border bg-background/50 text-sm text-muted-foreground">
        No balance changes in parsed metadata
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto rounded-lg border border-border bg-background/60">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="sticky top-0 bg-card text-xs uppercase tracking-[0.14em] text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Asset</th>
            <th className="px-4 py-3">Account</th>
            <th className="px-4 py-3 text-right">Before</th>
            <th className="px-4 py-3 text-right">After</th>
            <th className="px-4 py-3 text-right">Delta</th>
          </tr>
        </thead>
        <tbody>
          {diffs.map((diff) => (
            <tr key={diff.id} className="border-t border-border">
              <td className="px-4 py-3">
                <div className="font-medium">{diff.symbol}</div>
                <div className="font-mono text-xs text-muted-foreground">
                  {diff.mint ? shortAddress(diff.mint) : "lamports"}
                </div>
              </td>
              <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                {shortAddress(diff.account, 5)}
              </td>
              <td className="px-4 py-3 text-right font-mono text-xs">
                {diff.preAmount}
              </td>
              <td className="px-4 py-3 text-right font-mono text-xs">
                {diff.postAmount}
              </td>
              <td
                className={cn(
                  "px-4 py-3 text-right font-mono text-xs font-semibold",
                  diff.direction === "increase"
                    ? "text-emerald-300"
                    : "text-red-300",
                )}
              >
                {diff.deltaAmount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ComputeChart({ tree }: { tree: CPITreeResult }) {
  const data = tree.compute.slice(0, 10).map((item) => ({
    name: item.programLabel,
    short: shortAddress(item.programId, 4),
    units: item.units,
    invocations: item.invocations,
  }));

  if (!data.length) {
    return (
      <div className="flex h-full items-center justify-center rounded-lg border border-border bg-background/50 text-sm text-muted-foreground">
        No compute consumption logs found
      </div>
    );
  }

  return (
    <div className="h-full rounded-lg border border-border bg-background/60 p-4">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 12, right: 18 }}>
          <CartesianGrid stroke="rgba(148, 163, 184, 0.18)" horizontal={false} />
          <XAxis type="number" stroke="rgba(226, 232, 240, 0.54)" fontSize={12} />
          <YAxis
            type="category"
            dataKey="name"
            width={118}
            stroke="rgba(226, 232, 240, 0.54)"
            fontSize={12}
            tickFormatter={(value: string) =>
              value.length > 16 ? `${value.slice(0, 15)}...` : value
            }
          />
          <Tooltip
            cursor={{ fill: "rgba(153, 69, 255, 0.08)" }}
            contentStyle={{
              background: "#100d1d",
              border: "1px solid rgba(148, 163, 184, 0.22)",
              borderRadius: 8,
              color: "#f8fafc",
            }}
          />
          <Bar dataKey="units" fill="#9945FF" radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function logClass(log: CPILogEntry) {
  switch (log.kind) {
    case "invoke":
      return "border-blue-300/20 bg-blue-400/10 text-blue-100";
    case "program-log":
    case "data":
    case "return":
      return "border-amber-300/20 bg-amber-400/10 text-amber-100";
    case "success":
      return "border-emerald-300/20 bg-emerald-400/10 text-emerald-100";
    case "error":
      return "border-red-300/20 bg-red-400/10 text-red-100";
    case "compute":
      return "border-primary/20 bg-primary/10 text-purple-100";
    default:
      return "border-border bg-card text-muted-foreground";
  }
}
