import { usd } from '@/lib/format';
import type { ScanResult } from '@/lib/types';

function Barcode({ text }: { text: string }) {
  let x = 0;
  const bars = [...text].map((c, i) => {
    const n = c.charCodeAt(0);
    const w = 1 + (n % 3);
    const rect = <rect key={i} x={x} width={w} height="40" />;
    x += w + 1 + ((n >> 2) % 3);
    return rect;
  });
  return <svg viewBox={`0 0 ${x} 40`} preserveAspectRatio="none" fill="#1d1a14" aria-hidden="true">{bars}</svg>;
}

const money = (n: number | null) =>
  n === null ? '—' : <span className={n >= 0 ? 'up' : 'dn'}>{n > 0 ? '+' : ''}{usd(n)}</span>;

export default function VerdictCard({ result }: { result: ScanResult }) {
  const { address, summary } = result;
  const { net } = summary;
  const fields: [string, React.ReactNode][] = [
    ['Wallet', `${address.slice(0, 6)}…${address.slice(-6)}`],
    ['Skill', summary.skill],
    ['Net PnL', money(net)],
    ['Total profit', money(summary.profit)],
    ['Total loss', money(summary.loss)],
  ];
  return (
    <div className="id">
      {net ? (
        <div className="photo">
          <img src={net > 0 ? '/art/bull.webp' : '/art/bear.webp'} alt={net > 0 ? 'Black stone bull in rippling water' : 'Red bear in rippling water'} />
        </div>
      ) : (
        <div className="photo noverdict">{net === 0 ? 'Net PnL is zero' : 'PnL is unavailable for this wallet'}</div>
      )}
      <div className="fields">
        <div className="idhead">
          <span className="idpill">RADAR ID</span>
          <span className="circles"><i /><i /><i /></span>
        </div>
        {fields.map(([k, v], i) => (
          <div className="f" key={k} style={{ animationDelay: `${0.35 + i * 0.1}s` }}><span>{k}</span><b>{v}</b></div>
        ))}
        <div className="code"><Barcode text={address} /><small>{address}</small></div>
      </div>
    </div>
  );
}
