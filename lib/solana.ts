import { Connection } from "@solana/web3.js";

export function getRpcUrl() {
  const rpcUrl = (
    process.env.SOLANA_RPC_URL ||
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ||
    ""
  ).trim();

  if (!rpcUrl) {
    throw new Error(
      "Missing Solana RPC URL. Add SOLANA_RPC_URL to .env.local.",
    );
  }

  return rpcUrl;
}

export function createSolanaConnection() {
  return new Connection(getRpcUrl(), "confirmed");
}
