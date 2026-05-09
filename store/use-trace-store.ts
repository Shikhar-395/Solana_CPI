"use client";

import { create } from "zustand";

import {
  buildCPITree,
  type CPITreeResult,
  type ParsedTransactionWithMetaLike,
} from "@/lib/parser";

export type InspectorTab = "logs" | "diffs" | "compute";

type TraceStore = {
  signature: string;
  transaction: ParsedTransactionWithMetaLike | null;
  tree: CPITreeResult | null;
  rpcUrl: string | null;
  selectedNodeId: string | null;
  replayIndex: number;
  activeTab: InspectorTab;
  loading: boolean;
  error: string | null;
  loadSignature: (signature: string) => Promise<void>;
  selectNode: (nodeId: string | null) => void;
  setReplayIndex: (index: number) => void;
  stepReplay: (direction: -1 | 1) => void;
  setActiveTab: (tab: InspectorTab) => void;
  reset: () => void;
};

export const useTraceStore = create<TraceStore>((set, get) => ({
  signature: "",
  transaction: null,
  tree: null,
  rpcUrl: null,
  selectedNodeId: null,
  replayIndex: 0,
  activeTab: "logs",
  loading: false,
  error: null,

  async loadSignature(signature) {
    const cleanSignature = signature.trim();
    if (!cleanSignature) return;

    const current = get();
    if (current.signature === cleanSignature && current.tree && !current.error) {
      return;
    }

    set({
      signature: cleanSignature,
      transaction: null,
      tree: null,
      selectedNodeId: null,
      replayIndex: 0,
      loading: true,
      error: null,
    });

    try {
      const response = await fetch(
        `/api/transaction/${encodeURIComponent(cleanSignature)}`,
        {
          cache: "no-store",
        },
      );
      const payload = (await response.json()) as {
        transaction?: ParsedTransactionWithMetaLike;
        rpcUrl?: string;
        error?: string;
      };

      if (!response.ok || !payload.transaction) {
        throw new Error(payload.error ?? "Transaction could not be loaded.");
      }

      const tree = buildCPITree(payload.transaction);
      const firstNodeId = tree.nodes[0]?.id ?? null;

      set({
        transaction: payload.transaction,
        tree,
        rpcUrl: payload.rpcUrl ?? null,
        selectedNodeId: firstNodeId,
        replayIndex: 0,
        loading: false,
        error: null,
      });
    } catch (error) {
      set({
        transaction: null,
        tree: null,
        selectedNodeId: null,
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Transaction could not be loaded.",
      });
    }
  },

  selectNode(nodeId) {
    const tree = get().tree;
    const index = tree?.nodes.findIndex((node) => node.id === nodeId) ?? -1;

    set({
      selectedNodeId: nodeId,
      replayIndex: index >= 0 ? index : get().replayIndex,
    });
  },

  setReplayIndex(index) {
    const tree = get().tree;
    if (!tree?.nodes.length) return;

    const clamped = Math.min(Math.max(index, 0), tree.nodes.length - 1);
    set({
      replayIndex: clamped,
      selectedNodeId: tree.nodes[clamped]?.id ?? null,
    });
  },

  stepReplay(direction) {
    const tree = get().tree;
    if (!tree?.nodes.length) return;

    const next = Math.min(
      Math.max(get().replayIndex + direction, 0),
      tree.nodes.length - 1,
    );

    set({
      replayIndex: next,
      selectedNodeId: tree.nodes[next]?.id ?? null,
    });
  },

  setActiveTab(activeTab) {
    set({ activeTab });
  },

  reset() {
    set({
      signature: "",
      transaction: null,
      tree: null,
      rpcUrl: null,
      selectedNodeId: null,
      replayIndex: 0,
      activeTab: "logs",
      loading: false,
      error: null,
    });
  },
}));
