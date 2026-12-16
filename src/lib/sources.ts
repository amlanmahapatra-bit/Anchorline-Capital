import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { q } from './db';
import { getNews } from './alpaca';
import { isMuted, weightOf, type SourceStats } from './learning';

export interface SourceDef { id: string; name: string; kind: 'api' | 'rss' | 'atom'; url?: string; note: string }

/**
 * The registry of public news and filings the system follows. Which items are acted on, and how
 * much each source counts, is decided at run time from the per-source track record (learning.ts).
 */
export const SOURCES: SourceDef[] = [
  { id: 'alpaca_news', name: 'Alpaca News (Benzinga wire)', kind: 'api', note: 'Ticker-tagged headlines' },
  { id: 'sec_8k', name: 'SEC EDGAR 8-K filings', kind: 'atom', note: 'Material events filed by companies',
    url: 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&count=40&output=atom' },
  { id: 'prnewswire', name: 'PR Newswire', kind: 'rss', note: 'Company press releases', url: 'https://www.prnewswire.com/rss/news-releases-list.rss' },
  { id: 'globenewswire', name: 'GlobeNewswire (public companies)', kind: 'rss', note: 'Company press releases',
    url: 'https://www.globenewswire.com/RssFeed/orgclass/1/feedTitle/GlobeNewswire%20-%20News%20about%20Public%20Companies' },
  { id: 'marketwatch', name: 'MarketWatch top stories', kind: 'rss', note: 'Market news', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories' },
  { id: 'fed', name: 'Federal Reserve press releases', kind: 'rss', note: 'Regulator / macro', url: 'https://www.federalreserve.gov/feeds/press_all.xml' },
  { id: 'bbc_business', name: 'BBC Business', kind: 'rss', note: 'General business news', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' },
];

export interface RawItem { sourceId: string; title: string; summary: string; url: string; publishedAt: Date; symbols: string[] }

export const itemId = (url: string) => createHash('sha1').update(url).digest('hex').slice(0, 16);

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', textNodeName: '#text' });
const arr = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const text = (v: any): string => (typeof v === 'string' ? v : v?.['#text'] ?? '');
const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

export function parseFeed(sourceId: string, body: string): RawItem[] {
  const doc = xml.parse(body);
  const out: RawItem[] = [];
  for (const it of arr(doc?.rss?.channel?.item)) {
    const url = text(it.link) || text(it.guid);
    const when = new Date(text(it.pubDate) || text(it['dc:date']));
    if (!url || isNaN(+when)) continue;
    out.push({ sourceId, title: strip(text(it.title)), summary: strip(text(it.description)).slice(0, 500), url, publishedAt: when, symbols: [] });
  }
  for (const en of arr(doc?.feed?.entry)) {
    const link = arr<any>(en.link)[0];
    const url = link?.['@_href'] ?? '';
    const when = new Date(text(en.updated) || text(en.published));
    if (!url || isNaN(+when)) continue;
    out.push({ sourceId, title: strip(text(en.title)), summary: strip(text(en.summary)).slice(0, 500), url, publishedAt: when, symbols: [] });
  }
  return out;
}

async function fetchOne(def: SourceDef, since: Date): Promise<RawItem[]> {
  if (def.kind === 'api') {
    const news = await getNews(since.toISOString(), 50);
    return news.map((n) => ({
      sourceId: def.id, title: n.headline, summary: (n.summary ?? '').slice(0, 500), url: n.url,
      publishedAt: new Date(n.created_at), symbols: n.symbols ?? [],
    }));
  }
  const res = await fetch(def.url!, {
    headers: { 'User-Agent': process.env.SEC_USER_AGENT ?? 'AnchorlineCapital research bot', Accept: 'application/xml,text/xml,*/*' },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseFeed(def.id, await res.text());
}

export async function seedSources() {
  for (const s of SOURCES) {
    await q(
      `INSERT INTO sources(id, name, kind, url) VALUES ($1,$2,$3,$4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind, url = EXCLUDED.url`,
      [s.id, s.name, s.kind, s.url ?? null],
    );
  }
}

/** Pull every source; one failing feed never stops the others. Returns how many items were new. */
export async function ingest(since: Date): Promise<{ added: number; errors: string[] }> {
  await seedSources();
  const errors: string[] = [];
  let added = 0;
  const results = await Promise.allSettled(SOURCES.map((s) => fetchOne(s, since)));
  for (let i = 0; i < SOURCES.length; i++) {
    const def = SOURCES[i], r = results[i];
    if (r.status === 'rejected') {
      const msg = r.reason instanceof Error ? r.reason.message : String(r.reason);
      errors.push(`${def.id}: ${msg}`);
      await q(`UPDATE sources SET last_error = $2 WHERE id = $1`, [def.id, msg.slice(0, 300)]);
      continue;
    }
    let fresh = 0;
    for (const it of r.value.filter((x) => x.publishedAt >= since && x.title)) {
      const ins = await q(
        `INSERT INTO news_items(id, source_id, title, summary, url, published_at, symbols)
         VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT (id) DO NOTHING RETURNING id`,
        [itemId(it.url), it.sourceId, it.title, it.summary, it.url, it.publishedAt.toISOString(), JSON.stringify(it.symbols)],
      );
      if (ins.length) fresh++;
    }
    added += fresh;
    await q(`UPDATE sources SET last_ok = now(), last_error = NULL, items_seen = items_seen + $2 WHERE id = $1`, [def.id, fresh]);
  }
  return { added, errors };
}

export interface SourceWeights { [sourceId: string]: { weight: number; muted: boolean } }

export async function sourceWeights(): Promise<SourceWeights> {
  const rows = await q<SourceStats & { id: string }>(`SELECT id, n_trades, wins, sum_return FROM sources`);
  const out: SourceWeights = {};
  for (const r of rows) out[r.id] = { weight: weightOf(r), muted: isMuted(r) };
  return out;
}
