/** What each audience may and may not see. Shown on every view and on the home page. */
export type ViewKey = 'karthik' | 'families' | 'family' | 'anand';

export interface Guardrail { key: ViewKey; href: string; name: string; audience: string; purpose: string; sees: string[]; never: string[] }

export const GUARDRAILS: Guardrail[] = [
  {
    key: 'karthik', href: '/karthik', name: 'Investment head', audience: 'Karthik',
    purpose: 'The full picture: every trade, why it was made, and what it costs to run.',
    sees: ['Every trade with its written reason and news links', 'Daily running cost (AI + hosting)', 'Skipped ideas, quiet-day explanations', 'All emails received and rule changes', 'News sources and how far each is trusted'],
    never: ['Cannot change rules here: rules change only by email from squad_1@pg27.mesaschool.co', 'Orders only on the Trade page: PIN, written reason and news required, 10% cap and 3-day exit still apply'],
  },
  {
    key: 'families', href: '/families', name: 'All 14 families', audience: 'Points of contact',
    purpose: 'One row per client family so each contact can find their family.',
    sees: ['Each family’s share, current value and gain/loss', 'A link to that family’s own view'],
    never: ['No individual trades, reasons or news', 'No running costs, emails or rules', 'Read-only'],
  },
  {
    key: 'family', href: '/family/1', name: 'One family', audience: 'A family’s point of contact',
    purpose: 'Only that family’s proportional share of the portfolio.',
    sees: ['Value, gain/loss and trades scaled to the family’s share', 'Why each current holding is owned', 'When each holding must be sold'],
    never: ['No other family’s numbers', 'No running costs, emails or rules', 'Read-only'],
  },
  {
    key: 'anand', href: '/anand', name: 'Owner summary', audience: 'Mr Anand',
    purpose: 'A short answer to “how is the portfolio doing overall?”.',
    sees: ['Portfolio value and return', 'Trades completed and how many were profitable', 'Best and worst trade'],
    never: ['No trade-by-trade detail or news', 'No running costs, emails or rules', 'Read-only'],
  },
];
export const guardrail = (k: ViewKey) => GUARDRAILS.find((g) => g.key === k)!;
