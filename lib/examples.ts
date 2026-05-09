export type ExampleTransaction = {
  label: string;
  signature: string;
  description: string;
  tone: "swap" | "deep" | "versioned" | "failure";
};

export const EXAMPLE_TRANSACTIONS: ExampleTransaction[] = [
  {
    label: "Jupiter Route",
    signature:
      "4szj447RpcgtXjxfxGu3y7wB2KmV1sRazK4iiE317dnDhoWqTvXuUMhtJ32xfgSb4PQL39T3kLwyC52NdmjHU32C",
    description: "Jupiter route with Raydium swap CPIs",
    tone: "swap",
  },
  {
    label: "Raydium Swap",
    signature:
      "2TjobdvhLXDxMhUi2SVC6jUFsXPK6EHcYc9GV7CsnwrmWCCQ5SAj1bKTkRMM8r3QW82Vo2Ji1eqyJ9oMdi4Y2b5X",
    description: "Compact Raydium trace with token transfers",
    tone: "deep",
  },
  {
    label: "MEV Route",
    signature:
      "2ZpFzrkVz5wpDJqeHyzwMpuuyTcdjwicooz8LySd2n7uaTzQ3HJvFNmvQCJNKCTTo2SW5Ki6PuSW4QUAZs4SHzxW",
    description: "Jupiter, Raydium, swaps, transfers, and tip activity",
    tone: "versioned",
  },
  {
    label: "Token-2022 Fail",
    signature:
      "5f8TbBiz7HpJAFyCMC6tpc4NmGAfBQ2CuoZL3X1BGKznvYYoQFSpdzrjg6X2yxyyd2msCs5TVN2RJwjpyhVdXHL7",
    description: "Failed Token-2022 transfer path",
    tone: "failure",
  },
  {
    label: "CLMM Failure",
    signature:
      "2nPKxNenW6Nx1jxGPg3umF3ThBKgfdH7XzVX9f4XpzuRmYVWcTfRQu5wVnwZ2zr9wPJ9LS6s98zXLNCg3xAdsaE9",
    description: "Raydium CLMM failure with useful logs",
    tone: "failure",
  },
];

export function findExampleBySignature(signature: string) {
  return EXAMPLE_TRANSACTIONS.find((example) => example.signature === signature);
}
