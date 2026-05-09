import { describe, expect, test } from "bun:test";

import {
  buildAccountDiffs,
  buildCPITree,
  classifyLogMessage,
  type ParsedTransactionWithMetaLike,
} from "../lib/parser";

const PROGRAM_A = "A11111111111111111111111111111111111111111";
const PROGRAM_B = "B11111111111111111111111111111111111111111";
const PROGRAM_C = "C11111111111111111111111111111111111111111";
const ALT_PROGRAM = "ALT111111111111111111111111111111111111111";

function txFixture(
  overrides: Partial<ParsedTransactionWithMetaLike> = {},
): ParsedTransactionWithMetaLike {
  return {
    slot: 1,
    blockTime: 1_700_000_000,
    transaction: {
      signatures: ["sig111111111111111111111111111111111111111111111111111111111111111"],
      message: {
        accountKeys: [
          { pubkey: "payer111111111111111111111111111111111111", signer: true, writable: true },
          { pubkey: PROGRAM_A, signer: false, writable: false },
          { pubkey: PROGRAM_B, signer: false, writable: false },
          { pubkey: PROGRAM_C, signer: false, writable: false },
        ],
        instructions: [
          {
            programId: PROGRAM_A,
            accounts: ["payer111111111111111111111111111111111111"],
            parsed: { type: "top" },
          },
        ],
        recentBlockhash: "blockhash111111111111111111111111111111111",
      },
    },
    meta: {
      err: null,
      fee: 5000,
      preBalances: [1_000_000_000, 0, 0, 0],
      postBalances: [999_995_000, 0, 0, 0],
      preTokenBalances: [],
      postTokenBalances: [],
      innerInstructions: [
        {
          index: 0,
          instructions: [
            { programId: PROGRAM_B, accounts: ["payer111111111111111111111111111111111111"] },
            { programId: PROGRAM_C, accounts: ["payer111111111111111111111111111111111111"] },
          ],
        },
      ],
      logMessages: [
        `Program ${PROGRAM_A} invoke [1]`,
        "Program log: Instruction: Top",
        `Program ${PROGRAM_B} invoke [2]`,
        `Program ${PROGRAM_B} consumed 100 of 200000 compute units`,
        `Program ${PROGRAM_B} success`,
        `Program ${PROGRAM_C} invoke [2]`,
        "Program log: Instruction: Child",
        `Program ${PROGRAM_C} success`,
        `Program ${PROGRAM_A} success`,
      ],
    },
    ...overrides,
  } as unknown as ParsedTransactionWithMetaLike;
}

describe("buildCPITree", () => {
  test("reconstructs a successful nested CPI tree from log depth markers", () => {
    const result = buildCPITree(txFixture());

    expect(result.failed).toBe(false);
    expect(result.nodes).toHaveLength(3);
    expect(result.rootNodes).toHaveLength(1);
    expect(result.rootNodes[0]?.children).toHaveLength(2);
    expect(result.nodes[1]?.parentId).toBe(result.rootNodes[0]?.id);
    expect(result.nodes[1]?.computeUnitsConsumed).toBe(100);
    expect(result.nodes.every((node) => node.status === "success")).toBe(true);
  });

  test("preserves failed transactions and attaches decoded error context", () => {
    const result = buildCPITree(
      txFixture({
        meta: {
          ...txFixture().meta,
          err: { InstructionError: [0, { Custom: 1 }] },
          logMessages: [
            `Program ${PROGRAM_A} invoke [1]`,
            `Program ${PROGRAM_B} invoke [2]`,
            `Program ${PROGRAM_B} failed: custom program error: 0x1`,
            `Program ${PROGRAM_A} failed: custom program error: 0x1`,
          ],
        },
      }),
    );

    expect(result.failed).toBe(true);
    expect(result.error?.instructionIndex).toBe(0);
    expect(result.error?.customCode).toBe(1);
    expect(result.nodes.filter((node) => node.status === "failed")).toHaveLength(2);
    expect(result.rootNodes[0]?.error).toContain("custom program error");
  });

  test("falls back to instruction metadata when logs are missing", () => {
    const base = txFixture();
    const result = buildCPITree({
      ...base,
      meta: {
        ...base.meta,
        logMessages: null,
      },
    } as unknown as ParsedTransactionWithMetaLike);

    expect(result.nodes).toHaveLength(3);
    expect(result.rootNodes[0]?.children).toHaveLength(2);
    expect(result.nodes[0]?.programId).toBe(PROGRAM_A);
  });

  test("resolves versioned transaction programs from loaded ALT addresses", () => {
    const result = buildCPITree({
      ...txFixture(),
      transaction: {
        signatures: ["sig"],
        message: {
          accountKeys: [
            { pubkey: "payer111111111111111111111111111111111111", signer: true, writable: true },
            { pubkey: PROGRAM_A, signer: false, writable: false },
          ],
          instructions: [{ programIdIndex: 2, accounts: [0], data: "abc" }],
          recentBlockhash: "blockhash",
        },
      },
      meta: {
        ...txFixture().meta,
        loadedAddresses: {
          writable: [ALT_PROGRAM],
          readonly: [],
        },
        innerInstructions: [],
        logMessages: null,
      },
    } as unknown as ParsedTransactionWithMetaLike);

    expect(result.accountKeys).toContain(ALT_PROGRAM);
    expect(result.nodes[0]?.programId).toBe(ALT_PROGRAM);
  });

  test("computes SOL and SPL token account deltas", () => {
    const base = txFixture();
    const diffs = buildAccountDiffs(
      {
        ...base,
        meta: {
          ...base.meta,
          preBalances: [2_000_000_000],
          postBalances: [1_500_000_000],
          preTokenBalances: [
            {
              accountIndex: 0,
              mint: "mint1111111111111111111111111111111111111",
              owner: "owner111111111111111111111111111111111111",
              uiTokenAmount: { amount: "1000000", decimals: 6 },
            },
          ],
          postTokenBalances: [
            {
              accountIndex: 0,
              mint: "mint1111111111111111111111111111111111111",
              owner: "owner111111111111111111111111111111111111",
              uiTokenAmount: { amount: "1250000", decimals: 6 },
            },
          ],
        },
      } as unknown as ParsedTransactionWithMetaLike,
      ["payer111111111111111111111111111111111111"],
    );

    expect(diffs.find((diff) => diff.symbol === "SOL")?.deltaAmount).toBe("-0.5");
    expect(diffs.find((diff) => diff.symbol === "SPL")?.deltaAmount).toBe("+0.25");
  });
});

describe("classifyLogMessage", () => {
  test("classifies runtime log families", () => {
    expect(classifyLogMessage(`Program ${PROGRAM_A} invoke [1]`)).toBe("invoke");
    expect(classifyLogMessage("Program log: Instruction: Swap")).toBe("program-log");
    expect(classifyLogMessage(`Program ${PROGRAM_A} success`)).toBe("success");
    expect(classifyLogMessage(`Program ${PROGRAM_A} failed: nope`)).toBe("error");
  });
});
