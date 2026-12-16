import { describe, it, expect } from 'vitest';
import { reportLines, renderText, renderHtml, reportSubject, type ReportData } from '../src/lib/report';

const base: ReportData = {
  sessionDate: '2026-12-17', equity: 102515.82, cash: 90000, prevEquity: 101000, bought: [], sold: [], closedEarlier: [], open: [],
  skips: [], noTradeReasons: [], emails: [], settingsChanges: [], llmCostSince: 0.01, settings: {} as any, sources: [],
};
const news = [{ title: 'Micron raises guidance on AI memory demand', url: 'https://news.test/mu', source_id: 'sec-8k' }];

describe('daily report email', () => {
  it('trading day: four short lines with what was bought and sold, why, and the news link', () => {
    const d = { ...base,
      bought: [{ symbol: 'MU', entry_notional: 4100, thesis: 'Micron lifted its outlook on AI memory demand, a catalyst not yet in the price.', news }],
      sold: [{ symbol: 'LLY', return_pct: 0.042, pnl: 210, exit_reason: 'take-profit target reached' }],
      open: [{ symbol: 'MU', deadline_date: '2026-12-21' }], settingsChanges: [{ note: 'Cap each stock at 5%' }] };
    const l = reportLines(d);
    expect(l).toHaveLength(4);
    const text = renderText(d);
    expect(text).toMatch(/Bought MU \$4,100\.00/); expect(text).toMatch(/Sold LLY \+4\.20%/);
    expect(text).toContain('https://news.test/mu'); expect(text).toMatch(/Rule change applied/);
    expect(text.split('\n')).toHaveLength(4);
    expect(renderHtml(d, { 'https://news.test/mu': 'https://img.test/mu.jpg' })).toContain('https://img.test/mu.jpg');
    expect(reportSubject(d)).toMatch(/TRADES MADE: bought MU · sold LLY/);
    expect(renderHtml(d)).toContain('/api/email/chart');
  });
  it('quiet day: still four lines, says nothing was done and why', () => {
    const d = { ...base, noTradeReasons: ['Reviewed 40 items; none was a specific, unpriced company event.'],
      skips: [{ symbol: 'BA', reason: 'Already up 7% today; the news looks priced in.', news: [{ title: 'Boeing wins order', url: 'https://news.test/ba', source_id: 'wire' }] }] };
    const text = renderText(d);
    expect(text.split('\n')).toHaveLength(4);
    expect(text).toMatch(/Changes: None/); expect(text).toMatch(/none was a specific/);
    expect(text).toContain('https://news.test/ba');
    expect(reportSubject(d)).toMatch(/QUIET DAY/);
    expect(renderHtml(d)).toContain('No trades today');
  });
});
