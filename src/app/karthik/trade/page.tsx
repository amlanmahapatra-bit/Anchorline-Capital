import { overview } from '@/lib/dash';
import { getFunds, getMarketNews } from '@/lib/market';
import { MANUAL_FUNDS } from '@/lib/manual';
import { Shell, usd, when } from '@/lib/ui';
import { submitTrade } from './actions';

export const dynamic = 'force-dynamic';

export default async function Trade({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string; symbol?: string }> }) {
  const sp = await searchParams;
  const [o, funds, news] = await Promise.all([overview(), getFunds(), getMarketNews(10, false)]);
  const locked = !process.env.TRADE_PIN;
  const cash = o.latest?.cash ?? 0, eq = o.latest?.equity ?? 0;
  const manual = o.trades.filter((t) => t.event_type === 'manual');
  const sym = MANUAL_FUNDS.includes(String(sp.symbol).toUpperCase()) ? String(sp.symbol).toUpperCase() : 'SPY';
  return (
    <Shell active="funds">
      <h1>Trade a fund</h1>
      <p className="sub">Investment head only. Orders go to the paper account, through the same limits as the automatic desk.</p>
      {sp.ok && <div className="card" style={{ borderColor: 'rgba(61,220,151,.4)', marginBottom: 14 }}><b className="up">Done.</b> {sp.ok}</div>}
      {sp.err && <div className="card" style={{ borderColor: 'rgba(239,90,95,.45)', marginBottom: 14 }}><b className="down">Not placed.</b> {sp.err}</div>}
      <div className="grid g2">
        <form action={submitTrade} className="card tradeform">
          <label>Fund
            <select name="symbol" defaultValue={sym}>{funds.map((f) => <option key={f.sym} value={f.sym}>{f.tag} · {f.name}{f.d ? ` · ${f.d.price.toFixed(2)}` : ''}</option>)}</select>
          </label>
          <label>Amount in USD (paper) <input name="amount" type="number" min="50" step="1" defaultValue="2000" required /></label>
          <label>News this trade is based on
            <select name="news" defaultValue=""><option value="">Paste a different link below…</option>{news.map((n) => <option key={n.link} value={`${n.title}|||${n.link}`}>{n.title.slice(0, 90)}</option>)}</select>
          </label>
          <label>…or headline <input name="newsTitle" placeholder="Headline (only if pasting a link)" /></label>
          <label>…and link <input name="newsUrl" placeholder="https://…" /></label>
          <label>Written reason (checkable: what happened, why it moves this fund, what would prove you wrong)
            <textarea name="thesis" rows={4} required minLength={40} placeholder="e.g. Oil fell sharply and energy drags the Dow; a bounce in the broad market funds is likely within three days because …" />
          </label>
          <label>Trading PIN <input name="pin" type="password" autoComplete="off" required /></label>
          <button className="btn" type="submit" disabled={locked}>Place paper order</button>
          {locked && <p className="muted" style={{ margin: 0 }}>Locked: add a <code>TRADE_PIN</code> environment variable in Vercel to enable trading.</p>}
        </form>
        <div className="card">
          <div className="eyebrow">Guardrails on this form</div>
          <ul className="plain">
            <li>Paper account only. Live trading is refused in code.</li>
            <li>Every order needs a written reason and the news item behind it, and both are saved in the trade log.</li>
            <li>No single holding above <b>10%</b> of the portfolio; the amount is cut down to fit if needed.</li>
            <li>Cash only, with a reserve held back, so the account never runs out of cash.</li>
            <li>Sold automatically within <b>3 trading days</b> (stop-loss and take-profit apply too).</li>
            <li>Same daily trade limit, one position per symbol, and daily-loss halt as the automatic desk.</li>
            <li>Not available on any other view.</li>
          </ul>
          <p className="muted">Portfolio {usd(eq)} · cash {usd(cash)}</p>
        </div>
      </div>
      <h2>Manual trades</h2>
      <div className="card tbl"><table>
        <thead><tr><th>Fund</th><th>Status</th><th className="num">In</th><th>Reason</th></tr></thead>
        <tbody>
          {manual.length === 0 && <tr><td colSpan={4} className="empty">No manual trades yet.</td></tr>}
          {manual.map((t) => <tr key={t.id}><td><b>{t.symbol}</b></td><td><span className={`tag ${t.status === 'closed' ? 'grey' : ''}`}>{t.status.replace('_', ' ')}</span>{t.deadline_date && t.status !== 'closed' && <div className="sub" style={{ margin: 0 }}>sell by {t.deadline_date}</div>}</td><td className="num">{usd(t.entry_notional)}<div className="sub" style={{ margin: 0 }}>{when(t.entry_at ?? t.created_at)}</div></td><td>{t.thesis}</td></tr>)}
        </tbody>
      </table></div>
    </Shell>
  );
}
