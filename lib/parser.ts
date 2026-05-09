import type {
  ParsedInstruction,
  ParsedTransactionWithMeta,
  PartiallyDecodedInstruction,
} from "@solana/web3.js";

import { programLabel, shortAddress } from "./programs";

/**
 * CPI Trace intentionally treats Solana RPC transaction JSON as data from the
 * edge of the universe: mostly well-formed, occasionally surprising, and often
 * slightly different depending on encoding, node version, transaction version,
 * and whether Address Lookup Tables were involved. The parser therefore uses
 * web3.js types as the happy-path contract, but most helpers below accept
 * unknown-ish records and normalize them defensively.
 */
export type ParsedTransaction = ParsedTransactionWithMeta;

export type CPIStatus = "success" | "failed" | "unknown";

export type CPILogKind =
  | "invoke"
  | "program-log"
  | "success"
  | "error"
  | "compute"
  | "data"
  | "return"
  | "neutral";

export interface CPILogEntry {
  /** Zero-based position in meta.logMessages. This lets the UI preserve exact RPC order. */
  index: number;
  /** Original log line, unmodified, so users can compare with explorers. */
  message: string;
  /** UI-friendly classification derived from the log prefix and Solana runtime format. */
  kind: CPILogKind;
  /** Program id found in runtime logs such as "Program <id> invoke [2]". */
  programId?: string;
  /** Runtime invocation depth from the square brackets. Solana starts top-level calls at 1. */
  logDepth?: number;
  /** Compute units consumed by this program when the runtime emitted a consumed line. */
  computeUnitsConsumed?: number;
  /** Compute budget remaining/limit reported by the runtime in the same consumed line. */
  computeUnitsLimit?: number;
  /** Error text after "failed:" when available. */
  error?: string;
}

export interface NormalizedInstruction {
  /**
   * Stable parser reference. This is not a Solana concept; it is how CPI Trace
   * deduplicates instruction objects after combining logs with meta.innerInstructions.
   */
  ref: string;
  /** Top-level instruction index from transaction.message.instructions. */
  topLevelInstructionIndex: number;
  /** Index inside meta.innerInstructions[topLevelInstructionIndex], null for top level. */
  innerInstructionIndex: number | null;
  /** Program id resolved from parsed JSON, compiled indexes, or ALT-loaded addresses. */
  programId: string;
  /** Human label when known; otherwise shortened program id. */
  programLabel: string;
  /** Accounts already resolved to public-key strings whenever the RPC response allows it. */
  accounts: string[];
  /** web3.js parsed instruction payload, if RPC could parse the program. */
  parsed?: unknown;
  /** Original program label from RPC, for example "spl-token" or "system". */
  program?: string;
  /** Partially decoded instruction data, when jsonParsed still cannot decode the program. */
  data?: string;
  /** Compiled program id index, useful for versioned/ALT fallback debugging. */
  programIdIndex?: number;
  /** stackHeight is sometimes emitted by newer RPC nodes and can corroborate log depth. */
  stackHeight?: number | null;
}

export interface CPINode {
  /** Stable UI id. React Flow uses this directly. */
  id: string;
  /** Parent invocation id. Null means top-level instruction. */
  parentId: string | null;
  /** Child invocations, populated after flat parsing so the result is hierarchical. */
  children: CPINode[];
  /** Preorder sequence across the transaction, used by replay controls. */
  sequence: number;
  /** Zero-based visual depth. Runtime log depth 1 becomes visual depth 0. */
  depth: number;
  /** Original runtime log depth when known. Missing-log fallbacks infer this value. */
  logDepth: number;
  /** Program identity and display helpers. */
  programId: string;
  programLabel: string;
  shortProgramId: string;
  /** Instruction indexes that tie this node back to the Solana transaction metadata. */
  topLevelInstructionIndex: number | null;
  innerInstructionIndex: number | null;
  instructionRef?: string;
  /** True for transaction.message.instructions, false for CPI children. */
  isTopLevel: boolean;
  /** Runtime outcome. Failed transactions can still contain successful sibling nodes. */
  status: CPIStatus;
  /** Best available failure reason for this invocation. */
  error?: string;
  /** Logs attributed to this invocation by stack reconstruction. */
  logs: CPILogEntry[];
  /** Account keys touched by the instruction, resolved when possible. */
  accounts: string[];
  /** Normalized instruction payload for details panels and future decoders. */
  instruction?: NormalizedInstruction;
  parsed?: unknown;
  data?: string;
  program?: string;
  programIdIndex?: number;
  stackHeight?: number | null;
  /** Compute info parsed from "Program <id> consumed X of Y compute units". */
  computeUnitsConsumed?: number;
  computeUnitsLimit?: number;
  /** Root-to-current ids, filled after hierarchy construction. */
  path: string[];
  /** Root-to-current program ids for quick display/debugging. */
  pathProgramIds: string[];
}

export interface AccountDiff {
  id: string;
  account: string;
  owner?: string;
  mint?: string;
  symbol: "SOL" | "SPL";
  label: string;
  preAmount: string;
  postAmount: string;
  deltaAmount: string;
  deltaRaw: string;
  decimals: number;
  direction: "increase" | "decrease" | "neutral";
}

export interface ComputeSummary {
  programId: string;
  programLabel: string;
  units: number;
  invocations: number;
}

export interface ParsedTransactionError {
  raw: unknown;
  message: string;
  instructionIndex?: number;
  customCode?: number;
}

export interface CPITreeResult {
  signature: string;
  slot?: number;
  blockTime?: number | null;
  feeLamports: number;
  failed: boolean;
  error?: ParsedTransactionError;
  accountKeys: string[];
  logs: CPILogEntry[];
  nodes: CPINode[];
  rootNodes: CPINode[];
  accountDiffs: AccountDiff[];
  compute: ComputeSummary[];
  stats: {
    totalInvocations: number;
    failedInvocations: number;
    maxDepth: number;
    totalComputeUnits: number;
  };
}

type LooseRecord = Record<string, unknown>;

type NormalizedInstructionSet = {
  topLevel: NormalizedInstruction[];
  innerByTopLevel: Map<number, NormalizedInstruction[]>;
};

type StackFrame = {
  id: string;
  logDepth: number;
  topLevelInstructionIndex: number | null;
};

const UNKNOWN_PROGRAM_ID = "UnknownProgram111111111111111111111111111";

const INVOKE_RE = /^Program ([1-9A-HJ-NP-Za-km-z]+) invoke \[(\d+)]$/;
const SUCCESS_RE = /^Program ([1-9A-HJ-NP-Za-km-z]+) success$/;
const FAILED_RE = /^Program ([1-9A-HJ-NP-Za-km-z]+) failed: (.+)$/;
const COMPUTE_RE =
  /^Program ([1-9A-HJ-NP-Za-km-z]+) consumed (\d+) of (\d+) compute units$/;

/**
 * The main parser entry point. It deliberately returns both flat and
 * hierarchical forms:
 *
 * - nodes: best for replay, search, and React Flow node/edge generation.
 * - rootNodes: best for recursive inspectors and tests that care about shape.
 *
 * The reconstruction rule is:
 * 1. Trust logMessages for parent/child structure because only logs contain
 *    actual runtime stack depth.
 * 2. Attach transaction.message.instructions and meta.innerInstructions in
 *    runtime order to enrich those log-derived invocations.
 * 3. If logs are missing, malformed, or incomplete, synthesize a conservative
 *    tree from instruction metadata so the UI never goes blank.
 */
export function buildCPITree(tx: ParsedTransactionWithMetaLike): CPITreeResult {
  const accountKeys = collectAccountKeys(tx);
  const instructions = normalizeInstructionSet(tx, accountKeys);
  const logs = normalizeLogs(tx);
  const error = decodeTransactionError(tx.meta?.err);
  const failedInstructionIndex = error?.instructionIndex;

  const nodes: CPINode[] = [];
  const nodesById = new Map<string, CPINode>();
  const usedInstructionRefs = new Set<string>();
  const topLevelNodeByIndex = new Map<number, string>();
  const innerCursorByTopLevel = new Map<number, number>();

  /**
   * The runtime stack is keyed by Solana log depth. We keep it sparse instead
   * of using an array because malformed logs occasionally skip a depth; walking
   * downward to the nearest known frame gives a graceful fallback.
   */
  const stack = new Map<number, StackFrame>();
  let nextTopLevelIndex = 0;
  let sequence = 0;

  const createNode = (input: {
    parentId: string | null;
    logDepth: number;
    topLevelInstructionIndex: number | null;
    innerInstructionIndex: number | null;
    programId: string;
    instruction?: NormalizedInstruction;
    status?: CPIStatus;
  }) => {
    const id =
      input.instruction?.ref ??
      `log:${sequence}:d${input.logDepth}:${input.programId}`;
    const node: CPINode = {
      id,
      parentId: input.parentId,
      children: [],
      sequence,
      depth: Math.max(input.logDepth - 1, 0),
      logDepth: input.logDepth,
      programId: input.programId,
      programLabel: programLabel(input.programId),
      shortProgramId: shortAddress(input.programId),
      topLevelInstructionIndex: input.topLevelInstructionIndex,
      innerInstructionIndex: input.innerInstructionIndex,
      instructionRef: input.instruction?.ref,
      isTopLevel: input.innerInstructionIndex === null,
      status: input.status ?? "unknown",
      logs: [],
      accounts: input.instruction?.accounts ?? [],
      instruction: input.instruction,
      parsed: input.instruction?.parsed,
      data: input.instruction?.data,
      program: input.instruction?.program,
      programIdIndex: input.instruction?.programIdIndex,
      stackHeight: input.instruction?.stackHeight,
      path: [],
      pathProgramIds: [],
    };

    sequence += 1;
    nodes.push(node);
    nodesById.set(node.id, node);

    if (input.instruction) {
      usedInstructionRefs.add(input.instruction.ref);
    }

    if (
      input.innerInstructionIndex === null &&
      typeof input.topLevelInstructionIndex === "number"
    ) {
      topLevelNodeByIndex.set(input.topLevelInstructionIndex, node.id);
    }

    return node;
  };

  for (const log of logs) {
    if (log.kind === "invoke" && log.programId && log.logDepth) {
      const logDepth = log.logDepth;
      let instruction: NormalizedInstruction | undefined;
      let parentId: string | null = null;
      let topLevelInstructionIndex: number | null = null;
      let innerInstructionIndex: number | null = null;

      if (logDepth <= 1) {
        topLevelInstructionIndex = nextTopLevelIndex;
        instruction = instructions.topLevel[topLevelInstructionIndex];
        nextTopLevelIndex += 1;
        innerCursorByTopLevel.set(topLevelInstructionIndex, 0);
      } else {
        const parent = findNearestFrame(stack, logDepth - 1);
        parentId = parent?.id ?? null;
        topLevelInstructionIndex = parent?.topLevelInstructionIndex ?? null;

        if (typeof topLevelInstructionIndex === "number") {
          const innerCursor = innerCursorByTopLevel.get(topLevelInstructionIndex) ?? 0;
          instruction =
            instructions.innerByTopLevel.get(topLevelInstructionIndex)?.[innerCursor];
          innerInstructionIndex = innerCursor;
          innerCursorByTopLevel.set(topLevelInstructionIndex, innerCursor + 1);
        }
      }

      const programId =
        instruction?.programId && instruction.programId !== UNKNOWN_PROGRAM_ID
          ? instruction.programId
          : log.programId;

      const node = createNode({
        parentId,
        logDepth,
        topLevelInstructionIndex,
        innerInstructionIndex,
        programId,
        instruction,
      });

      node.logs.push(log);
      stack.set(logDepth, {
        id: node.id,
        logDepth,
        topLevelInstructionIndex,
      });
      pruneStackDeeperThan(stack, logDepth);
      continue;
    }

    const target = findBestLogTarget(stack, nodesById, log.programId);

    if (target) {
      target.logs.push(log);

      if (log.kind === "compute") {
        target.computeUnitsConsumed = log.computeUnitsConsumed;
        target.computeUnitsLimit = log.computeUnitsLimit;
      }

      if (log.kind === "success") {
        target.status = "success";
        stack.delete(target.logDepth);
        pruneStackDeeperThan(stack, target.logDepth);
      }

      if (log.kind === "error") {
        target.status = "failed";
        target.error = log.error;
        stack.delete(target.logDepth);
        pruneStackDeeperThan(stack, target.logDepth);
      }
    }
  }

  /**
   * In real RPC responses, logMessages can be null for old transactions or
   * disabled validator configs. The app is still useful in that case: it can
   * show top-level instructions and grouped inner instructions, even though the
   * exact nested CPI stack is unknowable. This fallback is also used to append
   * any instructions that logs did not cover.
   */
  for (const instruction of instructions.topLevel) {
    if (usedInstructionRefs.has(instruction.ref)) continue;

    const topStatus =
      !tx.meta?.err || failedInstructionIndex !== instruction.topLevelInstructionIndex
        ? tx.meta?.err
          ? "unknown"
          : "success"
        : "failed";

    const topNode = createNode({
      parentId: null,
      logDepth: 1,
      topLevelInstructionIndex: instruction.topLevelInstructionIndex,
      innerInstructionIndex: null,
      programId: instruction.programId,
      instruction,
      status: topStatus,
    });

    if (topNode.status === "failed" && error?.message) {
      topNode.error = error.message;
    }
  }

  for (const [topLevelIndex, innerInstructions] of instructions.innerByTopLevel) {
    const parentId = topLevelNodeByIndex.get(topLevelIndex) ?? null;
    const parent = parentId ? nodesById.get(parentId) : undefined;
    const parentDepth = parent?.logDepth ?? 1;

    for (const instruction of innerInstructions) {
      if (usedInstructionRefs.has(instruction.ref)) continue;

      createNode({
        parentId,
        logDepth: parentDepth + 1,
        topLevelInstructionIndex: topLevelIndex,
        innerInstructionIndex: instruction.innerInstructionIndex,
        programId: instruction.programId,
        instruction,
        status: tx.meta?.err ? "unknown" : "success",
      });
    }
  }

  const rootNodes = buildHierarchy(nodes, nodesById);
  assignPaths(rootNodes, [], []);

  const accountDiffs = buildAccountDiffs(tx, accountKeys);
  const compute = summarizeCompute(nodes);
  const totalComputeUnits =
    typeof tx.meta?.computeUnitsConsumed === "number"
      ? tx.meta.computeUnitsConsumed
      : compute.reduce((sum, item) => sum + item.units, 0);

  return {
    signature: tx.transaction?.signatures?.[0] ?? "",
    slot: tx.slot,
    blockTime: tx.blockTime,
    feeLamports: tx.meta?.fee ?? 0,
    failed: Boolean(tx.meta?.err),
    error,
    accountKeys,
    logs,
    nodes,
    rootNodes,
    accountDiffs,
    compute,
    stats: {
      totalInvocations: nodes.length,
      failedInvocations: nodes.filter((node) => node.status === "failed").length,
      maxDepth: nodes.reduce((max, node) => Math.max(max, node.depth), 0),
      totalComputeUnits,
    },
  };
}

export type ParsedTransactionWithMetaLike = ParsedTransactionWithMeta & {
  meta?: (ParsedTransactionWithMeta["meta"] & LooseRecord) | null;
  transaction?: ParsedTransactionWithMeta["transaction"] & LooseRecord;
  slot?: number;
  blockTime?: number | null;
};

export function classifyLogMessage(message: string): CPILogKind {
  if (INVOKE_RE.test(message)) return "invoke";
  if (SUCCESS_RE.test(message)) return "success";
  if (FAILED_RE.test(message)) return "error";
  if (COMPUTE_RE.test(message)) return "compute";
  if (message.startsWith("Program log:")) return "program-log";
  if (message.startsWith("Program data:")) return "data";
  if (message.startsWith("Program return:")) return "return";
  if (/error|failed|panicked|insufficient/i.test(message)) return "error";
  return "neutral";
}

export function decodeTransactionError(
  rawError: unknown,
): ParsedTransactionError | undefined {
  if (!rawError) return undefined;

  if (typeof rawError === "string") {
    return {
      raw: rawError,
      message: prettifyRuntimeError(rawError),
    };
  }

  const err = asRecord(rawError);
  const instructionError = err ? err.InstructionError : undefined;

  if (Array.isArray(instructionError)) {
    const instructionIndex =
      typeof instructionError[0] === "number" ? instructionError[0] : undefined;
    const reason = instructionError[1];
    const reasonRecord = asRecord(reason);
    const custom =
      typeof reasonRecord?.Custom === "number" ? reasonRecord.Custom : undefined;

    return {
      raw: rawError,
      instructionIndex,
      customCode: custom,
      message: [
        typeof instructionIndex === "number"
          ? `Instruction #${instructionIndex} failed`
          : "Instruction failed",
        custom !== undefined
          ? `custom program error 0x${custom.toString(16)}`
          : prettifyRuntimeError(StringifySafe(reason)),
      ].join(": "),
    };
  }

  return {
    raw: rawError,
    message: prettifyRuntimeError(StringifySafe(rawError)),
  };
}

function normalizeLogs(tx: ParsedTransactionWithMetaLike): CPILogEntry[] {
  const messages = tx.meta?.logMessages ?? [];

  return messages.map((message, index) => {
    const invoke = message.match(INVOKE_RE);
    if (invoke) {
      return {
        index,
        message,
        kind: "invoke",
        programId: invoke[1],
        logDepth: Number(invoke[2]),
      };
    }

    const success = message.match(SUCCESS_RE);
    if (success) {
      return {
        index,
        message,
        kind: "success",
        programId: success[1],
      };
    }

    const failed = message.match(FAILED_RE);
    if (failed) {
      return {
        index,
        message,
        kind: "error",
        programId: failed[1],
        error: failed[2],
      };
    }

    const compute = message.match(COMPUTE_RE);
    if (compute) {
      return {
        index,
        message,
        kind: "compute",
        programId: compute[1],
        computeUnitsConsumed: Number(compute[2]),
        computeUnitsLimit: Number(compute[3]),
      };
    }

    return {
      index,
      message,
      kind: classifyLogMessage(message),
    };
  });
}

function normalizeInstructionSet(
  tx: ParsedTransactionWithMetaLike,
  accountKeys: string[],
): NormalizedInstructionSet {
  const message = asRecord(tx.transaction?.message);
  const rawTopLevel = Array.isArray(message?.instructions)
    ? message.instructions
    : [];

  const topLevel = rawTopLevel.map((instruction, index) =>
    normalizeInstruction(instruction, {
      accountKeys,
      ref: `top:${index}`,
      topLevelInstructionIndex: index,
      innerInstructionIndex: null,
    }),
  );

  const innerByTopLevel = new Map<number, NormalizedInstruction[]>();
  const rawInner = Array.isArray(tx.meta?.innerInstructions)
    ? tx.meta.innerInstructions
    : [];

  for (const group of rawInner) {
    const record = asRecord(group);
    const topLevelIndex = typeof record?.index === "number" ? record.index : -1;
    const groupInstructions = Array.isArray(record?.instructions)
      ? record.instructions
      : [];

    innerByTopLevel.set(
      topLevelIndex,
      groupInstructions.map((instruction, innerIndex) =>
        normalizeInstruction(instruction, {
          accountKeys,
          ref: `inner:${topLevelIndex}:${innerIndex}`,
          topLevelInstructionIndex: topLevelIndex,
          innerInstructionIndex: innerIndex,
        }),
      ),
    );
  }

  return { topLevel, innerByTopLevel };
}

function normalizeInstruction(
  instruction: unknown,
  context: {
    accountKeys: string[];
    ref: string;
    topLevelInstructionIndex: number;
    innerInstructionIndex: number | null;
  },
): NormalizedInstruction {
  const record = asRecord(instruction);
  const programIdIndex =
    typeof record?.programIdIndex === "number" ? record.programIdIndex : undefined;
  const programId =
    readPubkey(record?.programId) ??
    (typeof programIdIndex === "number"
      ? context.accountKeys[programIdIndex]
      : undefined) ??
    UNKNOWN_PROGRAM_ID;
  const accounts = normalizeInstructionAccounts(record?.accounts, context.accountKeys);

  return {
    ref: context.ref,
    topLevelInstructionIndex: context.topLevelInstructionIndex,
    innerInstructionIndex: context.innerInstructionIndex,
    programId,
    programLabel: programLabel(programId),
    accounts,
    parsed: record?.parsed,
    program: typeof record?.program === "string" ? record.program : undefined,
    data: typeof record?.data === "string" ? record.data : undefined,
    programIdIndex,
    stackHeight:
      typeof record?.stackHeight === "number" || record?.stackHeight === null
        ? record.stackHeight
        : undefined,
  };
}

function normalizeInstructionAccounts(
  accounts: unknown,
  accountKeys: string[],
): string[] {
  if (!Array.isArray(accounts)) return [];

  return accounts
    .map((account) => {
      if (typeof account === "number") return accountKeys[account];
      return readPubkey(account);
    })
    .filter((account): account is string => Boolean(account));
}

function collectAccountKeys(tx: ParsedTransactionWithMetaLike): string[] {
  const message = asRecord(tx.transaction?.message);
  const messageKeys = Array.isArray(message?.accountKeys)
    ? message.accountKeys.map(readPubkey)
    : [];

  /**
   * Versioned transactions can load addresses from ALTs. Depending on RPC
   * encoding and node version, those addresses may already be expanded into
   * message.accountKeys, may be present in meta.loadedAddresses, or may be
   * absent for jsonParsed responses. We append loaded addresses only when they
   * are not already present so compiled instruction indexes have the largest
   * possible keyspace to resolve against.
   */
  const loaded = asRecord(tx.meta?.loadedAddresses);
  const writableLoaded = Array.isArray(loaded?.writable)
    ? loaded.writable.map(readPubkey)
    : [];
  const readonlyLoaded = Array.isArray(loaded?.readonly)
    ? loaded.readonly.map(readPubkey)
    : [];

  const deduped: string[] = [];
  for (const key of [...messageKeys, ...writableLoaded, ...readonlyLoaded]) {
    if (key && !deduped.includes(key)) deduped.push(key);
  }

  return deduped;
}

export function buildAccountDiffs(
  tx: ParsedTransactionWithMetaLike,
  accountKeys = collectAccountKeys(tx),
): AccountDiff[] {
  const diffs: AccountDiff[] = [];
  const preBalances = tx.meta?.preBalances ?? [];
  const postBalances = tx.meta?.postBalances ?? [];

  const balanceCount = Math.max(preBalances.length, postBalances.length);
  for (let index = 0; index < balanceCount; index += 1) {
    const pre = BigInt(preBalances[index] ?? 0);
    const post = BigInt(postBalances[index] ?? 0);
    const delta = post - pre;
    if (delta === 0n) continue;

    const account = accountKeys[index] ?? `account[${index}]`;
    diffs.push({
      id: `sol:${index}`,
      account,
      symbol: "SOL",
      label: "SOL",
      preAmount: formatRawAmount(pre, 9),
      postAmount: formatRawAmount(post, 9),
      deltaAmount: formatSignedRawAmount(delta, 9),
      deltaRaw: delta.toString(),
      decimals: 9,
      direction: delta > 0n ? "increase" : "decrease",
    });
  }

  const tokenBalances = new Map<
    string,
    {
      accountIndex: number;
      account: string;
      owner?: string;
      mint: string;
      decimals: number;
      pre: bigint;
      post: bigint;
    }
  >();

  const mergeTokenBalance = (balance: unknown, side: "pre" | "post") => {
    const record = asRecord(balance);
    if (!record) return;

    const accountIndex =
      typeof record.accountIndex === "number" ? record.accountIndex : -1;
    const mint = typeof record.mint === "string" ? record.mint : "unknown-mint";
    const owner = typeof record.owner === "string" ? record.owner : undefined;
    const amountRecord = asRecord(record.uiTokenAmount);
    const decimals =
      typeof amountRecord?.decimals === "number" ? amountRecord.decimals : 0;
    const amountString =
      typeof amountRecord?.amount === "string" ? amountRecord.amount : "0";
    const rawAmount = parseBigInt(amountString);
    const key = `${accountIndex}:${mint}:${owner ?? ""}`;
    const existing = tokenBalances.get(key) ?? {
      accountIndex,
      account: accountKeys[accountIndex] ?? `account[${accountIndex}]`,
      owner,
      mint,
      decimals,
      pre: 0n,
      post: 0n,
    };

    existing[side] = rawAmount;
    tokenBalances.set(key, existing);
  };

  for (const balance of tx.meta?.preTokenBalances ?? []) {
    mergeTokenBalance(balance, "pre");
  }

  for (const balance of tx.meta?.postTokenBalances ?? []) {
    mergeTokenBalance(balance, "post");
  }

  for (const [key, balance] of tokenBalances) {
    const delta = balance.post - balance.pre;
    if (delta === 0n) continue;

    diffs.push({
      id: `spl:${key}`,
      account: balance.account,
      owner: balance.owner,
      mint: balance.mint,
      symbol: "SPL",
      label: shortAddress(balance.mint, 4),
      preAmount: formatRawAmount(balance.pre, balance.decimals),
      postAmount: formatRawAmount(balance.post, balance.decimals),
      deltaAmount: formatSignedRawAmount(delta, balance.decimals),
      deltaRaw: delta.toString(),
      decimals: balance.decimals,
      direction: delta > 0n ? "increase" : "decrease",
    });
  }

  return diffs.sort((a, b) => {
    if (a.symbol !== b.symbol) return a.symbol === "SOL" ? -1 : 1;
    return Math.abs(Number(b.deltaRaw)) - Math.abs(Number(a.deltaRaw));
  });
}

function summarizeCompute(nodes: CPINode[]): ComputeSummary[] {
  const byProgram = new Map<string, ComputeSummary>();

  for (const node of nodes) {
    if (!node.computeUnitsConsumed) continue;

    const existing = byProgram.get(node.programId) ?? {
      programId: node.programId,
      programLabel: node.programLabel,
      units: 0,
      invocations: 0,
    };

    existing.units += node.computeUnitsConsumed;
    existing.invocations += 1;
    byProgram.set(node.programId, existing);
  }

  return [...byProgram.values()].sort((a, b) => b.units - a.units);
}

function buildHierarchy(nodes: CPINode[], nodesById: Map<string, CPINode>): CPINode[] {
  for (const node of nodes) {
    node.children = [];
  }

  const roots: CPINode[] = [];

  for (const node of nodes) {
    if (node.parentId) {
      const parent = nodesById.get(node.parentId);
      if (parent) {
        parent.children.push(node);
        continue;
      }
    }

    roots.push(node);
  }

  for (const node of nodes) {
    node.children.sort((a, b) => a.sequence - b.sequence);
  }

  return roots.sort((a, b) => a.sequence - b.sequence);
}

function assignPaths(
  nodes: CPINode[],
  parentPath: string[],
  parentProgramPath: string[],
) {
  for (const node of nodes) {
    node.path = [...parentPath, node.id];
    node.pathProgramIds = [...parentProgramPath, node.programId];
    assignPaths(node.children, node.path, node.pathProgramIds);
  }
}

function findNearestFrame(
  stack: Map<number, StackFrame>,
  depth: number,
): StackFrame | undefined {
  for (let cursor = depth; cursor >= 1; cursor -= 1) {
    const frame = stack.get(cursor);
    if (frame) return frame;
  }

  return undefined;
}

function findBestLogTarget(
  stack: Map<number, StackFrame>,
  nodesById: Map<string, CPINode>,
  programId?: string,
): CPINode | undefined {
  const depths = [...stack.keys()].sort((a, b) => b - a);

  if (programId) {
    for (const depth of depths) {
      const node = nodesById.get(stack.get(depth)?.id ?? "");
      if (node?.programId === programId) return node;
    }
  }

  const top = depths[0];
  return typeof top === "number" ? nodesById.get(stack.get(top)?.id ?? "") : undefined;
}

function pruneStackDeeperThan(stack: Map<number, StackFrame>, depth: number) {
  for (const key of stack.keys()) {
    if (key > depth) stack.delete(key);
  }
}

function readPubkey(value: unknown): string | undefined {
  if (typeof value === "string") return value;

  const record = asRecord(value);
  if (!record) return undefined;

  if (typeof record.pubkey === "string") return record.pubkey;

  const maybePublicKey = asRecord(record.publicKey);
  if (typeof maybePublicKey?.toBase58 === "function") {
    return String(maybePublicKey.toBase58());
  }

  if (typeof record.toBase58 === "function") {
    return String(record.toBase58());
  }

  return undefined;
}

function asRecord(value: unknown): LooseRecord | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  return value as LooseRecord;
}

function prettifyRuntimeError(value: string) {
  return value
    .replace(/^"|"$/g, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function StringifySafe(value: unknown) {
  if (typeof value === "string") return value;

  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function parseBigInt(value: string) {
  try {
    return BigInt(value);
  } catch {
    return 0n;
  }
}

function formatSignedRawAmount(value: bigint, decimals: number) {
  const prefix = value > 0n ? "+" : value < 0n ? "-" : "";
  return `${prefix}${formatRawAmount(value < 0n ? -value : value, decimals)}`;
}

function formatRawAmount(value: bigint, decimals: number) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const divisor = 10n ** BigInt(decimals);
  const whole = absolute / divisor;
  const fraction = absolute % divisor;

  if (decimals === 0) return `${negative ? "-" : ""}${whole.toString()}`;

  const padded = fraction.toString().padStart(decimals, "0");
  const trimmed = padded.replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole.toString()}${trimmed ? `.${trimmed}` : ""}`;
}

/**
 * These aliases keep the normalization logic readable without leaking web3.js
 * implementation details into tests. The runtime values are plain RPC JSON.
 */
type AnyParsedInstruction = ParsedInstruction | PartiallyDecodedInstruction;
void (undefined as unknown as AnyParsedInstruction);
