"use client";

import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Edge,
} from "@xyflow/react";
import { useEffect, useMemo } from "react";

import { CpiNode, type CpiFlowNode } from "@/components/trace/CpiNode";
import type { CPINode, CPITreeResult } from "@/lib/parser";
import { useTraceStore } from "@/store/use-trace-store";

const nodeTypes = {
  cpi: CpiNode,
};

type Positioned = {
  node: CPINode;
  x: number;
  y: number;
};

export function CpiFlow({ tree }: { tree: CPITreeResult }) {
  const selectedNodeId = useTraceStore((state) => state.selectedNodeId);
  const replayIndex = useTraceStore((state) => state.replayIndex);
  const selectNode = useTraceStore((state) => state.selectNode);
  const { fitView } = useReactFlow();

  const selectedNode = useMemo(
    () => tree.nodes.find((node) => node.id === selectedNodeId),
    [selectedNodeId, tree.nodes],
  );
  const highlighted = useMemo(() => new Set(selectedNode?.path ?? []), [selectedNode]);
  const replayNodeId = tree.nodes[replayIndex]?.id ?? null;

  const { flowNodes, flowEdges } = useMemo(() => {
    const positioned = layoutNodes(tree.rootNodes);

    const nodes: CpiFlowNode[] = positioned.map(({ node, x, y }) => ({
      id: node.id,
      type: "cpi",
      position: { x, y },
      data: {
        node,
        isHighlighted: highlighted.has(node.id),
        isReplayActive: replayNodeId === node.id,
      },
      draggable: true,
    }));

    const edges: Edge[] = tree.nodes
      .filter((node) => node.parentId)
      .map((node) => {
        const active = highlighted.has(node.id) && highlighted.has(node.parentId ?? "");

        return {
          id: `${node.parentId}->${node.id}`,
          source: node.parentId ?? "",
          target: node.id,
          animated: active,
          style: {
            stroke: active ? "#14F195" : "rgba(148, 163, 184, 0.4)",
            strokeWidth: active ? 2.4 : 1.4,
          },
        };
      });

    return { flowNodes: nodes, flowEdges: edges };
  }, [highlighted, replayNodeId, tree.nodes, tree.rootNodes]);

  useEffect(() => {
    window.setTimeout(() => fitView({ padding: 0.18, duration: 450 }), 80);
  }, [fitView, flowNodes.length]);

  return (
    <ReactFlow
      nodes={flowNodes}
      edges={flowEdges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, node) => selectNode(node.id)}
      fitView
      minZoom={0.18}
      maxZoom={1.4}
      className="trace-grid rounded-lg"
    >
      <Background color="rgba(153, 69, 255, 0.24)" gap={28} />
      <Controls position="bottom-left" />
      <MiniMap
        position="bottom-right"
        pannable
        zoomable
        nodeColor={(node) =>
          highlighted.has(node.id) ? "#14F195" : "rgba(153, 69, 255, 0.64)"
        }
        maskColor="rgba(8, 7, 16, 0.76)"
      />
    </ReactFlow>
  );
}

function layoutNodes(rootNodes: CPINode[]) {
  const positioned: Positioned[] = [];
  let cursor = 0;

  function visit(node: CPINode) {
    const y = cursor * 118;
    cursor += 1;

    positioned.push({
      node,
      x: node.depth * 292,
      y,
    });

    for (const child of node.children) {
      visit(child);
    }
  }

  for (const root of rootNodes) {
    visit(root);
    cursor += 0.35;
  }

  return positioned;
}
