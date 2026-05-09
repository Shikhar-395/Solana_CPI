export type ExampleTransaction = {
  label: string;
  signature: string;
  description: string;
  tone: "swap" | "deep" | "versioned" | "failure";
};

export const EXAMPLE_TRANSACTIONS: ExampleTransaction[] = [
  {
    label: "Deep Jupiter V6 Swap",
    signature: "4G19gMAMRfTZHu1vCHSLM4gcih9d1WvxJPiRAwXo92NwQ5C1mkhYwptaBD2Enp9GSPvCuPxNv5vCyVSx5kJXAtvy",
    description: "Deep nested CPI chain with multiple token programs and Raydium/Jupiter interaction",
    tone: "deep",
  },
  {
    label: "Recent Jupiter Route",
    signature: "Tr7i9fps9aTtpRhmA6eQ9BQBPT6Spu9s68vKmNd3GH9Hx8aK8zbVEkx3HJDSsrxiKCLsXHhPstFZpWZF646uVM6",
    description: "Complex Jupiter V6 swap with multiple inner CPIs",
    tone: "swap",
  },
  {
    label: "Raydium CLMM Swap",
    signature: "4FS34rcESpiQhrkaZxMvktWLVY72tQdLKphZJTFVo1mcz28eKcA1MXAAbS5rhPRcYjjrBoWwWCvvLCqn8na3XSQa",
    description: "Multi-program Raydium swap with token transfers",
    tone: "swap",
  },
  {
    label: "MEV + Jupiter Route",
    signature: "3EgQSeD9rxnLkyb2HvnMHqZh5ZEDA2oEFA2G5tfipHo4rcXvoWmid4v86FUZmfwvZfoUZMW9brHQCkmnW3w34hvL",
    description: "Jupiter route with tip + multiple swaps (versioned tx)",
    tone: "versioned",
  },
  {
    label: "Token-2022 Transfer Fail",
    signature: "5f8TbBiz7HpJAFyCMC6tpc4NmGAfBQ2CuoZL3X1BGKznvYYoQFSpdzrjg6X2yxyyd2msCs5TVN2RJwjpyhVdXHL7",
    description: "Failed Token-2022 instruction with clear custom error",
    tone: "failure",
  },
];

export function findExampleBySignature(signature: string) {
  return EXAMPLE_TRANSACTIONS.find((example) => example.signature === signature);
}
