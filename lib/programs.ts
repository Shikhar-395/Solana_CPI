export const KNOWN_PROGRAM_LABELS: Record<string, string> = {
  "11111111111111111111111111111111": "System",
  ComputeBudget111111111111111111111111111111: "Compute Budget",
  Stake11111111111111111111111111111111111111: "Stake",
  Vote111111111111111111111111111111111111111: "Vote",
  BPFLoaderUpgradeab1e11111111111111111111111: "BPF Loader",
  AddressLookupTab1e1111111111111111111111111: "Address Lookup Table",
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: "SPL Token",
  TokenzQdBNbLqP5VEhdkAS6EPF5QEbB23ZzrEhr5xw: "Token-2022",
  ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL: "Associated Token",
  JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: "Jupiter v6",
  JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB: "Jupiter v4",
  whirLbMiicVdio4qvUfM5KAg6Ct8V12GzjYodT5hV: "Orca Whirlpool",
  CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: "Raydium CLMM",
  CPMMoo8L3F4NbTegBCKVNf7QpKP1C7HZyctqa9F2gnT: "Raydium CPMM",
  RVKd61ztZW9wz38QHSRzqR6U5BqneYgzyZmRhmjsY3r: "Raydium AMM",
  srmqPvymJeFKQ4zYwRQqxZXwFkeDLB57wrJqP6P5F47: "OpenBook",
  metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s: "Token Metadata"
};

export function shortAddress(address: string, chars = 4) {
  if (!address) return "Unknown";
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function programLabel(programId: string) {
  return KNOWN_PROGRAM_LABELS[programId] ?? shortAddress(programId, 5);
}
