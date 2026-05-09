"use client";

import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Clock3 } from "lucide-react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { CPINode } from "@/lib/parser";

export type CpiNodeData = {
  node: CPINode;
  isHighlighted: boolean;
  isReplayActive: boolean;
};

export type CpiFlowNode = Node<CpiNodeData, "cpi">;

const DEPTH_ACCENTS = [
  "border-primary/60 bg-primary/10",
  "border-cyan-300/50 bg-cyan-300/10",
  "border-emerald-300/50 bg-emerald-300/10",
  "border-amber-300/50 bg-amber-300/10",
  "border-fuchsia-300/50 bg-fuchsia-300/10",
  "border-sky-300/50 bg-sky-300/10",
];

export function CpiNode({ data, selected }: NodeProps<CpiFlowNode>) {
  const { node, isHighlighted, isReplayActive } = data;
  const failed = node.status === "failed";
  const success = node.status === "success";
  const depthClass = DEPTH_ACCENTS[node.depth % DEPTH_ACCENTS.length];

  return (
    <motion.div
      initial={false}
      animate={
        isReplayActive
          ? {
              scale: [1, 1.035, 1],
              boxShadow: [
                "0 18px 60px rgba(0, 0, 0, 0.34)",
                "0 0 34px rgba(153, 69, 255, 0.48)",
                "0 18px 60px rgba(0, 0, 0, 0.34)",
              ],
            }
          : { scale: 1 }
      }
      transition={{ duration: 0.48 }}
      className={cn(
        "min-w-[218px] rounded-lg border bg-card/95 p-3 shadow-node backdrop-blur",
        depthClass,
        selected && "ring-2 ring-primary",
        isHighlighted && !selected && "ring-1 ring-solana-green/70",
        failed && "border-red-400/70 bg-red-400/10",
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-border !bg-primary"
      />
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{node.programLabel}</div>
            <div className="mt-1 truncate font-mono text-xs text-muted-foreground">
              {node.shortProgramId}
            </div>
          </div>
          {failed ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
          ) : success ? (
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-300"
              aria-hidden="true"
            />
          ) : (
            <Clock3 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={failed ? "destructive" : success ? "success" : "warning"}>
            {node.status}
          </Badge>
          <Badge variant="outline">depth {node.depth}</Badge>
          <Badge variant="outline">
            ix{" "}
            {node.innerInstructionIndex === null
              ? node.topLevelInstructionIndex
              : `${node.topLevelInstructionIndex}.${node.innerInstructionIndex}`}
          </Badge>
        </div>

        {node.computeUnitsConsumed ? (
          <div className="font-mono text-xs text-muted-foreground">
            {node.computeUnitsConsumed.toLocaleString()} CU
          </div>
        ) : null}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-border !bg-solana-green"
      />
    </motion.div>
  );
}
