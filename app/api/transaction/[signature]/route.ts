import { NextResponse } from "next/server";
import type { Connection } from "@solana/web3.js";

import { createSolanaConnection, getRpcUrl } from "@/lib/solana";

export const runtime = "nodejs";

const BASE58_SIGNATURE_RE = /^[1-9A-HJ-NP-Za-km-z]{64,100}$/;

export async function GET(
  _request: Request,
  context: { params: Promise<{ signature: string }> },
) {
  const { signature } = await context.params;

  if (!BASE58_SIGNATURE_RE.test(signature)) {
    return NextResponse.json(
      { error: "Invalid Solana transaction signature." },
      { status: 400 },
    );
  }

  try {
    const connection = createSolanaConnection();
    const transaction = await getTransactionJsonParsed(connection, signature);

    if (!transaction) {
      return NextResponse.json(
        {
          error:
            "Transaction was not found by the configured RPC. Try a historical RPC URL in NEXT_PUBLIC_SOLANA_RPC_URL.",
          rpcUrl: getRpcUrl(),
        },
        { status: 404 },
      );
    }

    return NextResponse.json({ transaction, rpcUrl: getRpcUrl() });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The Solana RPC request failed.",
        rpcUrl: getRpcUrl(),
      },
      { status: 500 },
    );
  }
}

async function getTransactionJsonParsed(connection: Connection, signature: string) {
  const config = {
    encoding: "jsonParsed",
    maxSupportedTransactionVersion: 0,
  } as const;

  try {
    return await connection.getTransaction(
      signature,
      config as Parameters<typeof connection.getTransaction>[1] & {
        encoding: "jsonParsed";
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    if (!shouldFallbackToRawRpc(message)) {
      throw error;
    }
  }

  const response = await fetch(getRpcUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "cpi-trace",
      method: "getTransaction",
      params: [signature, config],
    }),
    cache: "no-store",
  });

  const payload = (await response.json()) as {
    result?: unknown;
    error?: { message?: string };
  };

  if (!response.ok || payload.error) {
    throw new Error(
      payload.error?.message ?? `RPC returned HTTP ${response.status}`,
    );
  }

  return payload.result;
}

function shouldFallbackToRawRpc(message: string) {
  return (
    message.includes("Expected an array value") ||
    message.includes("StructError") ||
    message.includes("At path:")
  );
}
