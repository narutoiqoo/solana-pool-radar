"use client";
import { useEffect, useState } from "react";
import type { ScanResult } from "@/lib/types";

const usd = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : (n < 0 ? "-$" : "$") + Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: Math.abs(n) < 1 ? 4 : 0 });
const short = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-6)}` : a);
const EXAMPLE = "So11111111111111111111111111111111111111112";
const PAGE_NAMES = ["Meme trades", "Alt trades", "NFT trades", "Current holdings", "Highest holding", "Verdict card", "History"];

export default function Home() {
  const [address, setAddress] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0); // 0 meme,1 alt,2 nft,3 holdings,4 highest,5 verdict,6 history

  async function scan(addr?: string) {
    const target = (addr ?? address).trim();
    if (!target) { setError("Paste your Solana wallet address first."); return; }
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/scan?address=${encodeURIComponent(target)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Scan failed. Try again.");
      setResult(data as ScanResult);
      setPage(0);
    } catch (e) { setError(e instanceof Error ? e.message : "Scan failed."); }
    finally { setLoading(false); }
  }

  function restart() { setResult(null); setAddress(""); setPage(0); setError(""); }

  useEffect(() => {
    if (!result) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setPage((p) => Math.min(p + 1, PAGE_NAMES.length - 1));
      if (e.key === "ArrowLeft") setPage((p) => Math.max(p - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result]);

  const profit = result ? result.netPnlUsd >= 0 : true;
  const totalTrades = result ? result.memeTrades + result.altTrades : 0;
  const memeShare = totalTrades > 0 && result ? Math.round((result.memeTrades / totalTrades) * 100) : 0;

  return (
    <main className="page">
      <div className="waves" aria-hidden="true" />
      <header className="nav glass">
        <div className="brand"><img src="/logo.png" alt="" /><span>Solana Pool Radar</span></div>
        {result
          ? <button className="darkpill" onClick={restart}>Scan another address</button>
          : <span className="navtag">CoinGecko × Superteam Long Tail</span>}
      </header>

      {!result && (
        <section className="hero">
          <img className="herologo" src="/logo.png" alt="Solana Pool Radar logo" />
          <h1>Solana Pool Radar</h1>
          <p className="sub">One address in. Your trading story out — page by page.</p>
          <div className="checkbox glass">
            <label htmlFor="addr">Check your Solana address</label>
            <div className="scanbar">
              <input id="addr" value={address} onChange={(e) => setAddress(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && scan()}
                placeholder="Paste your Solana wallet address…" autoComplete="off" spellCheck={false} />
              <button className="cta" onClick={() => scan()} disabled={loading}>{loading ? "Scanning…" : "Scan"}</button>
            </div>
            <p className="hint">Read-only. Nothing is signed, nothing connects.
              <button className="linkbtn" onClick={() => { setAddress(EXAMPLE); scan(EXAMPLE); }}>Try an example wallet</button>
            </p>
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        </section>
      )}

      {result && (
        <section className="pager" aria-live="polite">
          <div className="pagerhead">
            <span className="walletchip glass">{short(result.address)}</span>
            <span className="pagecount">{page + 1} / {PAGE_NAMES.length} · {PAGE_NAMES[page]}</span>
          </div>
          {result.demo && <p className="demobadge">Demo data — add COINGECKO_API_KEY in Vercel env for live data</p>}

          <div className="pagestage" key={page}>
            {page === 0 && (
              <article className="bigcard glass">
                <span className="cardlabel">Page 1 · Meme trades</span>
                <strong className="bignum">{result.memeTrades}</strong>
                <p>{totalTrades > 0 ? `${memeShare}% of your token trades were meme trades.` : "No meme trades found for this wallet."}</p>
                <small>Estimated classification, based on token type and pool liquidity.</small>
              </article>
            )}
            {page === 1 && (
              <article className="bigcard glass">
                <span className="cardlabel">Page 2 · Alt trades</span>
                <strong className="bignum">{result.altTrades}</strong>
                <p>{totalTrades > 0 ? `${100 - memeShare}% of your token trades were alt / core-token trades.` : "No alt trades found for this wallet."}</p>
                <small>Core and major tokens, estimated classification.</small>
              </article>
            )}
            {page === 2 && (
              <article className="bigcard glass">
                <span className="cardlabel">Page 3 · NFT trades</span>
                <strong className="bignum">{result.nftTrades === null ? "—" : result.nftTrades}</strong>
                <p>{result.nftTrades === null ? "NFT activity source is unavailable right now." : "NFT buys and sells found for this wallet."}</p>
                <small>Source: {result.nftSource}</small>
              </article>
            )}
            {page === 3 && (
              <article className="bigcard glass wide">
                <span className="cardlabel">Page 4 · Current holdings</span>
                <strong className="bignum">{usd(result.holdingsValueUsd)}</strong>
                <p>{result.holdings.length} tokens in this wallet right now.</p>
                {result.holdings.length > 0 && (
                  <div className="tablewrap"><table>
                    <thead><tr><th>Token</th><th>Balance</th><th>Value</th><th>24h</th></tr></thead>
                    <tbody>{result.holdings.slice(0, 10).map((h) => (
                      <tr key={h.symbol + h.name}><td>{h.symbol} <small>{h.name}</small></td>
                        <td>{h.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}</td>
                        <td>{usd(h.valueUsd)}</td>
                        <td className={(h.change24h ?? 0) < 0 ? "neg" : "pos"}>{h.change24h === null ? "—" : `${h.change24h.toFixed(1)}%`}</td></tr>
                    ))}</tbody>
                  </table></div>
                )}
              </article>
            )}
            {page === 4 && (
              <article className="bigcard glass">
                <span className="cardlabel">Page 5 · Highest holding</span>
                <strong className="bignum">{result.highestHolding ? result.highestHolding.symbol : "—"}</strong>
                <p>{result.highestHolding
                  ? `${usd(result.highestHolding.valueUsd)} in ${result.highestHolding.name}${result.holdingsValueUsd > 0 ? ` — ${Math.round((result.highestHolding.valueUsd / result.holdingsValueUsd) * 100)}% of everything you hold` : ""}.`
                  : "No holdings found for this wallet."}</p>
                <small>Next page: your verdict card.</small>
              </article>
            )}
            {page === 5 && (
              <article className={`verdict idcard ${profit ? "bull" : "bear"}`}>
                <div className="idbarcode" aria-hidden="true">
                  {result.address.split("").map((c, i) => (
                    <span key={i} style={{ width: `${2 + (c.charCodeAt(0) % 4)}px` }} />
                  ))}
                </div>
                <div className="idphoto">
                  <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
                  {profit
                    ? <img src="/bull.webp" alt="Bull" />
                    : <img src="/bull-bear.webp" alt="Bear" className="bearcrop" />}
                </div>
                <div className="idbody">
                  <div className="idhead">
                    <span className="idpill">RADAR ID</span>
                    <span className="idcircles" aria-hidden="true"><i /><i /><i /></span>
                  </div>
                  <dl className="idfields">
                    <div><dt>wallet :</dt><dd>{short(result.address)}</dd></div>
                    <div><dt>skill :</dt><dd>{result.memeTrades >= result.altTrades ? "Meme trader" : "Alt trader"}{(result.nftTrades ?? 0) > 0 ? " · NFT" : ""}</dd></div>
                    <div><dt>net PnL :</dt><dd className={profit ? "pos" : "neg"}>{profit ? "+" : ""}{usd(result.netPnlUsd)}</dd></div>
                    <div><dt>total profit :</dt><dd className="pos">+{usd(result.totalProfitUsd)}</dd></div>
                    <div><dt>total loss :</dt><dd className="neg">-{usd(result.totalLossUsd)}</dd></div>
                  </dl>
                </div>
              </article>
            )}
            {page === 6 && (
              <article className="bigcard glass wide">
                <span className="cardlabel">History · All trades</span>
                <h2 className="histtitle">Trade history</h2>
                {result.trades.length === 0 ? <p>No trades returned for this wallet.</p> : (
                  <div className="tablewrap"><table>
                    <thead><tr><th>Token</th><th>Side</th><th>Type</th><th>Amount</th><th>DEX</th><th>Time</th></tr></thead>
                    <tbody>{result.trades.map((t, i) => (
                      <tr key={i}><td>{t.token}</td>
                        <td className={t.side === "sell" ? "neg" : "pos"}>{t.side}</td>
                        <td>{t.kind}</td><td>{usd(t.amountUsd)}</td><td>{t.dex ?? "—"}</td>
                        <td>{t.time ? new Date(t.time).toLocaleString() : "—"}</td></tr>
                    ))}</tbody>
                  </table></div>
                )}
                {result.notes.map((n) => <p key={n} className="note">{n}</p>)}
                <button className="cta" onClick={restart}>Scan another address</button>
              </article>
            )}
          </div>

          <div className="pagernav">
            <button className="navbtn" onClick={() => setPage((p) => Math.max(p - 1, 0))} disabled={page === 0}>← Back</button>
            <div className="dots" role="tablist" aria-label="Result pages">
              {PAGE_NAMES.map((name, i) => (
                <button key={name} role="tab" aria-selected={i === page} aria-label={name} title={name}
                  className={`dot${i === page ? " active" : ""}${i < page ? " done" : ""}`}
                  onClick={() => setPage(i)} />
              ))}
            </div>
            {page < PAGE_NAMES.length - 1
              ? <button className="cta" onClick={() => setPage((p) => Math.min(p + 1, PAGE_NAMES.length - 1))}>
                  {page === 4 ? "See verdict card →" : page === 5 ? "History →" : `Next: ${PAGE_NAMES[page + 1]} →`}
                </button>
              : <button className="cta" onClick={restart}>Scan another address</button>}
          </div>
          <p className="attrib">Scanned {new Date(result.scannedAt).toLocaleString()} · Data by CoinGecko API · NFT activity via {result.nftSource} · Not financial advice. Prices move.</p>
        </section>
      )}

      <footer>Solana Pool Radar · Built for the CoinGecko × Superteam Long Tail Hackathon · Data by CoinGecko API</footer>
    </main>
  );
}
