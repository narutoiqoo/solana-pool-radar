'use client';

import { useEffect, useRef, useState } from 'react';
import { amount, date, usd } from '@/lib/format';
import type { ScanResult, Section, TokenStat } from '@/lib/types';
import VerdictCard from './VerdictCard';

const AUTO_MS = 3500;
const CARD = 5;
const TOTAL = 7;

const Signed = ({ n }: { n: number | null }) =>
  n === null ? <>—</> : <span className={n >= 0 ? 'up' : 'dn'}>{n >= 0 ? '+' : ''}{usd(n)}</span>;

const Stats = ({ items }: { items: [string, React.ReactNode][] }) => (
  <div className="stats">
    {items.map(([k, v], i) => (
      <div className="stat" key={k} style={{ animationDelay: `${0.1 + i * 0.08}s` }}><span>{k}</span><b>{v}</b></div>
    ))}
  </div>
);

function Table({ head, rows, hold, stop }: { head: string[]; rows: React.ReactNode[][]; hold: () => void; stop: () => void }) {
  if (!rows.length) return <p className="unavailable">Nothing found for this wallet.</p>;
  return (
    <div className="scroll" onPointerMove={hold} onWheel={hold} onTouchStart={stop} tabIndex={0}>
      <table>
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ animationDelay: `${0.2 + Math.min(i, 8) * 0.06}s` }}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Body<T>({ section, children }: { section: Section<T>; children: (data: T) => React.ReactNode }) {
  if (!section.ok) return <p className="unavailable">{section.message}</p>;
  return <>{children(section.data)}{section.note && <p className="note">{section.note}</p>}</>;
}

const txLink = (sig: string | null, label: string) =>
  sig ? <a href={`https://solscan.io/tx/${encodeURIComponent(sig)}`} target="_blank" rel="noreferrer">{label}</a> : label;

export default function Deck({ result, onReset }: { result: ScanResult; onReset: () => void }) {
  const [page, setPage] = useState(0);
  const [back, setBack] = useState(false);
  const [auto, setAuto] = useState(true);
  const holdUntil = useRef(0);
  const bar = useRef<HTMLElement>(null);

  const hold = () => { holdUntil.current = performance.now() + 2500; };
  const stop = () => setAuto(false);
  const go = (to: number) => { setBack(to < page); holdUntil.current = 0; setPage(Math.max(0, Math.min(TOTAL - 1, to))); };

  // Auto-advance until the verdict card.
  const elapsed = useRef(0);
  useEffect(() => { elapsed.current = 0; }, [page]);
  useEffect(() => {
    if (page >= CARD) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      if (auto && now > holdUntil.current) elapsed.current += Math.max(0, Math.min(now - last, 100));
      last = now;
      if (bar.current) bar.current.style.width = `${Math.min(100, (elapsed.current / AUTO_MS) * 100)}%`;
      if (elapsed.current >= AUTO_MS) { elapsed.current = 0; setBack(false); setPage((p) => p + 1); return; }
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [page, auto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(page + 1);
      if (e.key === 'ArrowLeft') { setAuto(false); go(page - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const table = { hold, stop };
  const tokenPage = (title: string, section: Section<TokenStat[]>) => (
    <>
      <h2>{title}</h2>
      <p className="sub">Estimated classification. SOL and stablecoins are not listed.</p>
      <Body section={section}>
        {(list) => {
          const sorted = [...list].sort((a, b) => b.buys + b.sells - (a.buys + a.sells));
          const priced = list.filter((t) => t.pnl !== null);
          return (
            <>
              <Stats items={[
                ['Buys', list.reduce((a, t) => a + t.buys, 0)],
                ['Sells', list.reduce((a, t) => a + t.sells, 0)],
                ['PnL', <Signed key="p" n={priced.length ? priced.reduce((a, t) => a + t.pnl!, 0) : null} />],
              ]} />
              <Table {...table} head={['Token', 'Buys', 'Sells', 'PnL']} rows={sorted.map((t) => [t.symbol, t.buys, t.sells, <Signed key="p" n={t.pnl} />])} />
            </>
          );
        }}
      </Body>
    </>
  );

  function content() {
    const { meme, alt, nft, holdings, history } = result;
    switch (page) {
      case 0: return tokenPage('Meme trades', meme);
      case 1: return tokenPage('Alt trades', alt);
      case 2: return (
        <>
          <h2>NFT trades</h2>
          <p className="sub">Source: Magic Eden public wallet activity{result.mode === 'demo' ? ' (sample here)' : ''}</p>
          <Body section={nft}>
            {(list) => (
              <>
                <Stats items={[['Trades', list.length], ['Buys', list.filter((n) => n.side === 'Buy').length], ['Sells', list.filter((n) => n.side === 'Sell').length]]} />
                <Table {...table} head={['NFT', 'Side', 'Price', 'Date']} rows={list.map((n) => [txLink(n.signature, n.name), n.side, n.sol === null ? '—' : `${n.sol.toFixed(2)} SOL`, date(n.time)])} />
              </>
            )}
          </Body>
        </>
      );
      case 3: return (
        <>
          <h2>Current holdings</h2>
          <p className="sub">Total value {holdings.ok ? usd(holdings.data.total) : '—'}</p>
          <Body section={holdings}>
            {(h) => <Table {...table} head={['Token', 'Amount', 'Price', 'Value']} rows={h.items.map((t) => [t.symbol, amount(t.amount), usd(t.price), usd(t.value)])} />}
          </Body>
        </>
      );
      case 4: return (
        <>
          <h2>Highest holding</h2>
          <p className="sub">Largest current position by value</p>
          <Body section={holdings}>
            {(h) => {
              const top = h.items.find((t) => t.value !== null);
              if (!top) return <p className="unavailable">No priced holding was found.</p>;
              return (
                <div className="big">
                  <div className="coin">{top.symbol.slice(0, 6)}</div>
                  <b>{usd(top.value)}</b>
                  {h.total ? <p className="sub">{((top.value! / h.total) * 100).toFixed(1)}% of wallet value</p> : null}
                </div>
              );
            }}
          </Body>
        </>
      );
      default: return (
        <>
          <h2>History</h2>
          <p className="sub">{history.ok ? `${history.data.length} trades, newest first (${history.data.filter((t) => t.side === 'Buy').length} buys, ${history.data.filter((t) => t.side === 'Sell').length} sells)` : 'Trade history'}</p>
          <Body section={history}>
            {(list) => <Table {...table} head={['Date', 'Token', 'Side', 'Value']} rows={list.map((t) => [txLink(t.tx, date(t.time)), t.symbol, t.side, usd(t.usd)])} />}
          </Body>
          <div className="row again"><button className="pill" onClick={onReset}>Scan another address</button></div>
        </>
      );
    }
  }

  return (
    <section id="deck">
      <div className="top">
        <span aria-live="polite">{page + 1}/{TOTAL}</span>
        {page < CARD && <button className="ghost small" onClick={() => setAuto(!auto)}>{auto ? '❚❚ Pause' : '▶ Auto play'}</button>}
      </div>
      <div className="bar" style={{ visibility: page < CARD ? 'visible' : 'hidden' }}><i ref={bar} /></div>
      <div id="slot">
        {page === CARD ? (
          <VerdictCard result={result} />
        ) : (
          <div key={page} className={`card glass${back ? ' back' : ''}`}>{content()}</div>
        )}
      </div>
      <div className="navrow">
        <button className="arrow" onClick={() => { setAuto(false); go(page - 1); }} disabled={page === 0} aria-label="Back">←</button>
        <div className="dots" aria-hidden="true">{Array.from({ length: TOTAL }, (_, i) => <i key={i} className={i === page ? 'on' : ''} />)}</div>
        <button className={`arrow${page === 4 || page === CARD ? ' wide' : ''}`} onClick={() => go(page + 1)} disabled={page === TOTAL - 1} aria-label={page === 4 ? 'See your card' : page === CARD ? 'History' : 'Next'}>
          {page === 4 ? 'See your card →' : page === CARD ? 'History →' : '→'}
        </button>
      </div>
      <p className="credit">
        {result.mode === 'demo' ? 'Data by CoinGecko API in live mode. This screen shows sample data.' : 'Data by CoinGecko API. NFT activity from Magic Eden.'} Not financial advice.
      </p>
    </section>
  );
}
