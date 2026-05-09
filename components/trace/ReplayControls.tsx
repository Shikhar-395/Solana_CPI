"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CPITreeResult } from "@/lib/parser";
import { useTraceStore } from "@/store/use-trace-store";

export function ReplayControls({ tree }: { tree: CPITreeResult }) {
  const replayIndex = useTraceStore((state) => state.replayIndex);
  const setReplayIndex = useTraceStore((state) => state.setReplayIndex);
  const stepReplay = useTraceStore((state) => state.stepReplay);
  const current = tree.nodes[replayIndex];
  const max = Math.max(tree.nodes.length - 1, 0);

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-border bg-card/70 px-3 py-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => stepReplay(-1)}
        disabled={replayIndex <= 0}
        aria-label="Previous CPI"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </Button>
      <input
        aria-label="Replay CPI trace"
        type="range"
        min={0}
        max={max}
        value={replayIndex}
        onChange={(event) => setReplayIndex(Number(event.target.value))}
        className="h-2 min-w-0 flex-1 cursor-pointer accent-solana-purple"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => stepReplay(1)}
        disabled={replayIndex >= max}
        aria-label="Next CPI"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
      <div className="hidden min-w-[170px] text-right sm:block">
        <div className="truncate text-sm font-medium">
          {current?.programLabel ?? "No invocation"}
        </div>
        <div className="text-xs text-muted-foreground">
          {tree.nodes.length ? replayIndex + 1 : 0} / {tree.nodes.length}
        </div>
      </div>
    </div>
  );
}
