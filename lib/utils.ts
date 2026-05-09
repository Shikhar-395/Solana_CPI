import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatLamports(lamports: number) {
  return `${(lamports / 1_000_000_000).toLocaleString(undefined, {
    maximumFractionDigits: 9,
  })} SOL`;
}

export function formatUnixTime(blockTime?: number | null) {
  if (!blockTime) return "Unknown time";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(blockTime * 1000));
}
