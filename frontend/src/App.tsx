import { useEffect, useMemo, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { parseEther, formatEther } from "viem";
import { Scales, Coins, ListChecks, PlusCircle, WarningCircle, CheckCircle, Sparkle, Lock, Eye, Gavel } from "@phosphor-icons/react";
import { Hero3D } from "./Hero3D";
import { BgGeo } from "./BgGeo";
import {
  openMarket, back, submitEvidence, resolve, settle,
  openCommitWindow, commitEvidence, openRevealWindow, revealEvidence, closeRevealWindow, contest, tierStakeWei,
  getMarket, getCounts, listMarkets, MarketView, MarketRow,
} from "./contractService";

type Hex = `0x${string}`;
const STATUS_LABEL = ["open", "resolved", "settled", "", "commit window", "reveal window", "tier 2", "tier 3"];
function gen(wei: string): string { try { const v = formatEther(BigInt(wei || "0")); const n = Number(v); return Number.isFinite(n) && n >= 1 ? (Math.round(n * 1000) / 1000).toString() : v; } catch { return "0"; } }
function pct(a: string, b: string): number { const x = Number(a || 0), y = Number(b || 0); const t = x + y; return t > 0 ? Math.round((x / t) * 100) : 50; }

export function App() {
  const { address, isConnected } = useAccount();
  const acct = address as Hex | undefined;
  const [showCreate, setShowCreate] = useState(false);
  const [question, setQuestion] = useState(""); const [sideA, setSideA] = useState(""); const [sideB, setSideB] = useState("");
  const [betSide, setBetSide] = useState("SIDE_A"); const [stake, setStake] = useState(""); const [evidence, setEvidence] = useState("");
  const [crEv, setCrEv] = useState(""); const [crNonce, setCrNonce] = useState(""); const [contestStake, setContestStake] = useState("");
  const [markets, setMarkets] = useState<MarketRow[]>([]);
  const [counts, setCounts] = useState({ markets: 0, tickets: 0, resolved: 0 });
  const [selId, setSelId] = useState<number | null>(null);
  const [sel, setSel] = useState<MarketView | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState(""); const [netErr, setNetErr] = useState(false);

  async function refreshAll() {
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      const [c, l] = await Promise.all([getCounts(), listMarkets(60)]);
      setCounts(c); setMarkets(l);
      if (selId != null) { try { setSel(await getMarket(selId)); } catch {} }
      else if (l.length > 0) { setSelId(l[0].id); setSel(l[0]); }
      setNetErr(false);
    } catch { setNetErr(true); } finally { setLoading(false); }
  }
  useEffect(() => { refreshAll(); const t = setInterval(refreshAll, 12000); const onVis = () => { if (!document.hidden) refreshAll(); }; document.addEventListener("visibilitychange", onVis); return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function pick(id: number) { setSelId(id); setEvidence(""); setStake(""); try { setSel(await getMarket(id)); } catch { setSel(null); } }
  async function run<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> { setBusy(label); setNote(""); try { return await fn(); } catch (e) { setNote(String((e as Error).message || e).slice(0, 200)); return undefined; } finally { setBusy(null); refreshAll(); } }
  async function onCreate() { if (!acct) return; if (question.trim().length < 4) return setNote("Question required."); if (!sideA.trim() || !sideB.trim()) return setNote("Both side labels required."); const id = await run("Opening market", () => openMarket(acct!, question, sideA, sideB)); if (id != null) { setQuestion(""); setSideA(""); setSideB(""); setShowCreate(false); setSelId(id); } }
  async function onBack() { if (!acct || selId == null) return; if (!(Number(stake) > 0)) return setNote("Stake in GEN, e.g. 1."); await run(`Backing ${betSide}`, () => back(acct!, selId!, betSide, parseEther(stake.trim()))); setStake(""); }
  async function onEvidence() { if (!acct || selId == null) return; if (!evidence.trim().startsWith("https://")) return setNote("Submit one HTTPS evidence URL."); await run("Submitting evidence URL", () => submitEvidence(acct!, selId!, evidence)); setEvidence(""); }
  async function onResolve() { if (acct && selId != null) await run("Resolving (two-pass panel)", () => resolve(acct!, selId!)); }
  async function onSettle() { if (acct && selId != null) await run("Settling (pari-mutuel)", () => settle(acct!, selId!)); }
  async function onOpenCommit() { if (acct && selId != null) await run("Opening commit window", () => openCommitWindow(acct!, selId!)); }
  async function onCommit() { if (!acct || selId == null) return; if (!crEv.trim().startsWith("https://")) return setNote("Commit one HTTPS evidence URL."); if (!crNonce.trim()) return setNote("Nonce required."); await run("Committing evidence URL hash", () => commitEvidence(acct!, selId!, crEv, crNonce)); }
  async function onOpenReveal() { if (acct && selId != null) await run("Opening reveal window", () => openRevealWindow(acct!, selId!)); }
  async function onReveal() { if (!acct || selId == null) return; if (!crEv.trim().startsWith("https://") || !crNonce.trim()) return setNote("Paste the exact HTTPS URL + nonce you committed."); await run("Revealing evidence URL", () => revealEvidence(acct!, selId!, crEv, crNonce)); setCrEv(""); setCrNonce(""); }
  async function onCloseReveal() { if (acct && selId != null) await run("Closing reveal window", () => closeRevealWindow(acct!, selId!)); }
  async function onContest() { if (!acct || selId == null || !sel) return; const req = tierStakeWei(sel.tierLevel); const v = contestStake.trim() ? parseEther(contestStake.trim()) : req; if (v < req) return setNote("Stake below the tier requirement."); await run("Contesting (tier re-resolve)", () => contest(acct!, selId!, v)); setContestStake(""); }

  const resolvedRate = useMemo(() => counts.markets > 0 ? Math.round((counts.resolved / counts.markets) * 100) : 0, [counts]);

  return (
    <div className="fs">
      <BgGeo />
      <div className="top">
        <div className="brand"><b>Finalsay</b><span>prediction oracle</span></div>
        <div className="top-r"><span className={`live ${netErr ? "off" : ""}`}><i />{netErr ? "reconnecting" : "studionet"}</span><ConnectButton showBalance={false} chainStatus="none" accountStatus="address" /></div>
      </div>

      <section className="hero">
        <Hero3D />
        <div className="hero-in">
          <p className="eyebrow">on-chain pari-mutuel settlement</p>
          <h1>Stake a side.<br />The evidence has <em>the final say.</em></h1>
          <p className="lede">Backers stake GEN on SIDE A or SIDE B of an open question. Independent resolvers tender HTTPS source URLs; every validator renders the pages before counting corroboration and confidence. The winning side splits the pot.</p>
          <p className="src">Markets, stakes and evidence live in contract storage. Outcome decided by validators via <code>gl.nondet</code>, never an admin.</p>
        </div>
      </section>

      <div className="stats">
        <div className="stat"><b>{counts.markets}</b><span>markets</span></div>
        <div className="stat"><b>{counts.tickets}</b><span>tickets</span></div>
        <div className="stat"><b>{counts.resolved}</b><span>resolved</span></div>
        <div className="stat"><b>{resolvedRate}<i>%</i></b><span>settlement rate</span></div>
      </div>

      <div className="sec-h"><ListChecks size={17} weight="bold" /><h2>Markets</h2><span className="mut">stake / tender evidence / resolve / settle</span></div>
      <div className="desk"><div className="desk-l">
      {loading ? <div className="skel">{[0, 1, 2].map(i => <div key={i} className="sk" />)}</div>
        : markets.length === 0 ? <div className="empty">No markets yet. Open the first one below.</div>
          : <div className="mkts">{markets.map(m => (
            <button key={m.id} className={`mkt ${selId === m.id ? "on" : ""}`} onClick={() => pick(m.id)}>
              <div className="mkt-h"><span className="mkt-q">{m.question}</span><span className={`tag ${m.outcome || "pend"}`}>{m.outcome || STATUS_LABEL[m.status]}</span></div>
              <div className="splitbar"><i className="a" style={{ width: `${pct(m.poolA, m.poolB)}%` }} /><i className="b" style={{ width: `${100 - pct(m.poolA, m.poolB)}%` }} /></div>
              <div className="mkt-meta"><span className="mono">A {gen(m.poolA)} GEN</span><span className="mono">B {gen(m.poolB)} GEN</span><span className="mono">evidence {m.evidenceCount}</span>{m.confidence > 0 ? <span className="mono">conf {m.confidence}%</span> : null}</div>
            </button>))}</div>}

      </div><div className="desk-r">
      {sel && selId != null && (
        <div className="panel">
          <div className="sec-h" style={{ marginTop: 0 }}><Scales size={17} weight="bold" /><h2>{sel.question}</h2><span className={`tag ${sel.outcome || "pend"}`}>{sel.outcome || STATUS_LABEL[sel.status]}</span>{(sel.status === 1 || sel.status >= 6) ? <span className="tag pend">T{sel.tierLevel}</span> : null}{sel.revealedEvidenceCount > 0 ? <span className="tag pend">{sel.revealedEvidenceCount} revealed</span> : null}</div>
          <div className="sides">
            <div className={`side ${sel.outcome === "SIDE_A" ? "win-a" : ""}`}><div className="sl">SIDE A · {sel.sideA}</div><div className="sv">{gen(sel.poolA)} GEN</div></div>
            <div className={`side ${sel.outcome === "SIDE_B" ? "win-b" : ""}`}><div className="sl">SIDE B · {sel.sideB}</div><div className="sv">{gen(sel.poolB)} GEN</div></div>
          </div>
          <div className="kv"><span>evidence</span><b className="mono">{sel.evidenceCount} source(s)</b></div>
          {sel.corroborating > 0 && <div className="kv"><span>corroborating</span><b className="mono">{sel.corroborating}</b></div>}
          {sel.confidence > 0 && <div className="kv"><span>confidence</span><b className="mono">{sel.confidence}%</b></div>}
          {sel.evidence && <div className="evid"><div className="l">evidence tendered</div><pre>{sel.evidence}</pre></div>}
          {sel.rationale && <p className="why">{sel.rationale}</p>}
          <div className="actions">
            {sel.status === 0 && <>
              <div style={{ flex: 1, minWidth: 240 }}>
                <label>Stake side</label>
                <select value={betSide} onChange={e => setBetSide(e.target.value)}><option value="SIDE_A">SIDE_A — {sel.sideA}</option><option value="SIDE_B">SIDE_B — {sel.sideB}</option></select>
                <label>Stake (GEN)</label><input value={stake} onChange={e => setStake(e.target.value)} placeholder="e.g. 1" inputMode="decimal" />
                <button className="btn" disabled={!isConnected || !!busy} onClick={onBack}><Coins size={15} weight="bold" /> Back the side</button>
              </div>
              <div style={{ flex: 1, minWidth: 240 }}>
                <label>Tender one HTTPS evidence URL</label><textarea value={evidence} onChange={e => setEvidence(e.target.value)} placeholder="https://authoritative-source.example/report" disabled={sel.evidenceLocked === 1} />
                <button className="btn ghost" disabled={!isConnected || !!busy || sel.evidenceLocked === 1} onClick={onEvidence}><Sparkle size={15} weight="bold" /> Submit evidence</button>
                <button className="btn" style={{ marginLeft: 8 }} disabled={!isConnected || !!busy} onClick={onResolve}><Scales size={15} weight="bold" /> Resolve</button>
                {sel.evidenceLocked === 0 ? <button className="btn ghost" style={{ marginLeft: 8 }} disabled={!isConnected || !!busy} onClick={onOpenCommit}><Lock size={15} weight="bold" /> Open commit window</button> : null}
              </div>
            </>}
            {sel.status === 4 && <div style={{ flex: 1 }}>
              <label>Commit source URL (stored as sha256(url + nonce), revealed later)</label>
              <textarea value={crEv} onChange={e => setCrEv(e.target.value)} placeholder="https://source.example/report" />
              <input value={crNonce} onChange={e => setCrNonce(e.target.value)} placeholder="a secret nonce you keep" />
              <button className="btn" disabled={!isConnected || !!busy} onClick={onCommit}><Lock size={15} weight="bold" /> Commit hash</button>
              <button className="btn ghost" style={{ marginLeft: 8 }} disabled={!isConnected || !!busy} onClick={onOpenReveal}><Eye size={15} weight="bold" /> Open reveal window</button>
            </div>}
            {sel.status === 5 && <div style={{ flex: 1 }}>
              <label>Reveal — paste the EXACT source URL + nonce you committed</label>
              <textarea value={crEv} onChange={e => setCrEv(e.target.value)} placeholder="https://source.example/report" />
              <input value={crNonce} onChange={e => setCrNonce(e.target.value)} placeholder="nonce" />
              <button className="btn" disabled={!isConnected || !!busy} onClick={onReveal}><Eye size={15} weight="bold" /> Reveal evidence</button>
              <button className="btn ghost" style={{ marginLeft: 8 }} disabled={!isConnected || !!busy} onClick={onCloseReveal}><Lock size={15} weight="bold" /> Close reveal window</button>
            </div>}
            {sel.status === 1 && <>
              <button className="btn" disabled={!isConnected || !!busy} onClick={onSettle}><Coins size={15} weight="bold" /> Settle (pari-mutuel)</button>
              {sel.tierLevel < 3 ? <div style={{ flex: 1, minWidth: 240 }}>
                <label>Contest the outcome — stake &ge; {formatEther(tierStakeWei(sel.tierLevel))} GEN (escalates to tier {sel.tierLevel + 1})</label>
                <input value={contestStake} onChange={e => setContestStake(e.target.value)} placeholder={formatEther(tierStakeWei(sel.tierLevel))} inputMode="decimal" />
                <button className="btn ghost" disabled={!isConnected || !!busy} onClick={onContest}><Gavel size={15} weight="bold" /> Contest (tier re-resolve)</button>
              </div> : <p className="quiet">Tier 3 &middot; terminal, no further contest.</p>}
            </>}
            {sel.status === 2 && <p className="quiet"><CheckCircle size={15} weight="fill" /> Settled. Outcome {sel.outcome}.</p>}
          </div>
        </div>
      )}
      </div></div>

      <div className="sec-h"><PlusCircle size={17} weight="bold" /><h2>Open a market</h2></div>
      {!showCreate ? <button className="btn ghost" onClick={() => setShowCreate(true)}><PlusCircle size={15} weight="bold" /> New market</button>
        : <div className="panel">
          <label>Question</label><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="A binary, settleable question" />
          <label>Side A label</label><input value={sideA} onChange={e => setSideA(e.target.value)} placeholder="what SIDE_A means" />
          <label>Side B label</label><input value={sideB} onChange={e => setSideB(e.target.value)} placeholder="what SIDE_B means" />
          <button className="btn" disabled={!isConnected || !!busy} onClick={onCreate}>{isConnected ? "Open market" : "Connect a wallet"}</button>
        </div>}

      {netErr && <div className="strip"><WarningCircle size={14} weight="bold" /> Lost the studionet read; retrying every 12s.</div>}
      <div className="foot"><span>Finalsay · on studionet</span><span>{netErr ? "reconnecting" : "live"}</span></div>
      {(busy || note) && <div className="toast">{busy ? `${busy}…` : note}</div>}
    </div>
  );
}
