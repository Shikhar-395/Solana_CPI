# CPI Trace

Solana’s biggest strength — deep CPI composability — is also its biggest debugging nightmare.

Today developers stare at flat, unreadable logMessages and innerInstructions, mentally indenting 5-level-deep call stacks, grepping for “invoke [n]”, and guessing what 0x1771 actually means. A single failing Jupiter swap or Pump.fun mint can waste 30–60 minutes of painful manual tracing.

CPI Trace fixes it in seconds.

Paste any transaction signature (or drop a Solscan link) and you instantly get a beautiful, interactive CPI call tree built with @xyflow/react. Click any node to see its exact logs (color-coded), account balance diffs (green/red), and compute usage. A one-click replay slider walks you through the entire execution path with smooth animations, highlighting exactly where and why the transaction failed.

It’s Chrome DevTools for Solana programs — no more guessing, no more mental indentation, no more “assembly-level logs.”

## Live Demo
→ [put your Vercel URL here when you have it]

## Screenshots / Demo
![CPI Tree](screenshots/tree.png)
![Replay in action](screenshots/replay.gif)
![Failed transaction](screenshots/failure.png)

## Features
- Interactive CPI call tree with path highlighting
- Step-through replay with smooth animations
- Color-coded logs, account balance diffs, and compute breakdown
- Clear error banner with decoded custom errors
- Shareable links (`?sig=...`)
- 5 curated high-impact mainnet examples
- One-click Solscan link support

## Tech Stack
- Next.js 15 (App Router) + TypeScript + Tailwind
- Bun package manager
- @xyflow/react for the tree
- framer-motion for replay animations
- Zustand for state
- @solana/web3.js
- shadcn/ui + lucide-react + recharts

## Try it locally
```bash
bun install
bun run dev
```
