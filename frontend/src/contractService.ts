import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionStatus } from "genlayer-js/types";
import { CONTRACT_ADDRESS } from "./chain";

type Hex = `0x${string}`;
const TIMEOUT_MS = 240_000;

export type Outcome = "SIDE_A" | "SIDE_B" | "UNDETERMINED" | "";

// status: 0 OPEN, 1 RESOLVED, 2 SETTLED
export interface MarketView {
  creator: string;
  question: string;
  sideA: string;
  sideB: string;
  evidence: string;
  evidenceCount: number;
  poolA: string;
  poolB: string;
  status: number;
  outcome: Outcome;
  corroborating: number;
  confidence: number;
  rationale: string;
  revealedEvidenceCount: number;
  evidenceLocked: number;
  tierLevel: number;
  contestationStake: string;
  contestant: string;
}
export interface MarketRow extends MarketView { id: number; }

function readClient() { return createClient({ chain: studionet, account: createAccount() }); }
function writeClient(account: Hex) { return createClient({ chain: studionet, account }); }
async function waitAccepted(client: any, hash: Hex) { let timer: ReturnType<typeof setTimeout> | undefined; const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Transaction timed out")), TIMEOUT_MS); }); try { await Promise.race([client.waitForTransactionReceipt({ hash: hash as never, status: TransactionStatus.ACCEPTED, interval: 5000, retries: 64 }), timeout]); } finally { if (timer) clearTimeout(timer); } }
function pick(obj: any, key: string, idx: number): any { if (obj == null) return undefined; if (Array.isArray(obj)) return obj[idx]; if (typeof obj === "object" && key in obj) return obj[key]; return undefined; }
async function send(account: Hex, fn: string, args: any[], value: bigint = 0n): Promise<void> {
  const wc = writeClient(account);
  const h = (await wc.writeContract({ address: CONTRACT_ADDRESS as Hex, functionName: fn, args, value })) as Hex;
  await waitAccepted(wc, h);
}

export async function openMarket(account: Hex, question: string, sideA: string, sideB: string): Promise<number> {
  await send(account, "open_market", [question.trim(), sideA.trim(), sideB.trim()]);
  const c = await getCounts(); return c.markets - 1;
}
export async function back(account: Hex, marketId: number, side: string, stake: bigint): Promise<void> {
  if (stake <= 0n) throw new Error("Stake must be > 0");
  await send(account, "back", [marketId, side], stake);
}
export async function submitEvidence(account: Hex, marketId: number, evidence: string): Promise<void> { await send(account, "submit_evidence", [marketId, evidence.trim()]); }
export async function resolve(account: Hex, marketId: number): Promise<void> { await send(account, "resolve", [marketId]); }
export async function settle(account: Hex, marketId: number): Promise<void> { await send(account, "settle", [marketId]); }

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function openCommitWindow(account: Hex, marketId: number): Promise<void> { await send(account, "open_commit_window", [marketId]); }
export async function commitEvidence(account: Hex, marketId: number, evidence: string, nonce: string): Promise<string> {
  const h = await sha256Hex(evidence + nonce);
  await send(account, "commit_evidence", [marketId, h]);
  return h;
}
export async function openRevealWindow(account: Hex, marketId: number): Promise<void> { await send(account, "open_reveal_window", [marketId]); }
export async function revealEvidence(account: Hex, marketId: number, evidence: string, nonce: string): Promise<void> { await send(account, "reveal_evidence", [marketId, evidence, nonce]); }
export async function closeRevealWindow(account: Hex, marketId: number): Promise<void> { await send(account, "close_reveal_window", [marketId]); }
export async function contest(account: Hex, marketId: number, stake: bigint): Promise<void> {
  if (stake <= 0n) throw new Error("Stake must be > 0");
  await send(account, "contest", [marketId], stake);
}
export function tierStakeWei(tierLevel: number): bigint {
  const base = 10_000_000_000_000_000n; // 0.01 GEN
  return (2n ** BigInt(Math.max(1, tierLevel))) * base;
}
export async function getProtocolPool(): Promise<string> { const r: any = await readClient().readContract({ address: CONTRACT_ADDRESS as Hex, functionName: "get_protocol_pool", args: [] }); return String(r ?? "0"); }

export async function getMarket(id: number): Promise<MarketView> {
  const r: any = await readClient().readContract({ address: CONTRACT_ADDRESS as Hex, functionName: "get_market", args: [id] });
  return {
    creator: String(pick(r, "creator", 0) ?? ""),
    question: String(pick(r, "question", 1) ?? ""),
    sideA: String(pick(r, "side_a", 2) ?? ""),
    sideB: String(pick(r, "side_b", 3) ?? ""),
    evidence: String(pick(r, "evidence", 4) ?? ""),
    evidenceCount: Number(pick(r, "evidence_count", 5) ?? 0),
    poolA: String(pick(r, "pool_a", 6) ?? "0"),
    poolB: String(pick(r, "pool_b", 7) ?? "0"),
    status: Number(pick(r, "status", 8) ?? 0),
    outcome: String(pick(r, "outcome", 9) ?? "") as Outcome,
    corroborating: Number(pick(r, "corroborating", 10) ?? 0),
    confidence: Number(pick(r, "confidence", 11) ?? 0),
    rationale: String(pick(r, "rationale", 12) ?? ""),
    revealedEvidenceCount: Number(pick(r, "revealed_evidence_count", 13) ?? 0),
    evidenceLocked: Number(pick(r, "evidence_locked", 14) ?? 0),
    tierLevel: Number(pick(r, "tier_level", 15) ?? 1),
    contestationStake: String(pick(r, "contestation_stake", 16) ?? "0"),
    contestant: String(pick(r, "contestant", 17) ?? ""),
  };
}
export async function getCounts(): Promise<{ markets: number; tickets: number; resolved: number }> {
  const r: any = await readClient().readContract({ address: CONTRACT_ADDRESS as Hex, functionName: "get_counts", args: [] });
  const p = String(r).split("||").map((x) => Number(x) || 0);
  return { markets: p[0] || 0, tickets: p[1] || 0, resolved: p[2] || 0 };
}
export async function listMarkets(maxRows = 60): Promise<MarketRow[]> {
  const { markets } = await getCounts();
  if (markets === 0) return [];
  const ids: number[] = []; for (let i = markets - 1; i >= 0 && i >= markets - maxRows; i--) ids.push(i);
  const rows = await Promise.all(ids.map(async (id) => { try { const m = await getMarket(id); return { id, ...m }; } catch { return null; } }));
  return rows.filter((r): r is MarketRow => r !== null);
}
