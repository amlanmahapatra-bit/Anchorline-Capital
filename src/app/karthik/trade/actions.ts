'use server';
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { placeManualTrade } from '@/lib/manual';

export async function submitTrade(form: FormData) {
  // Trading exists only on Karthik's Trade page: refuse a submission that did not come from it.
  const from = (await headers()).get('referer') ?? '';
  if (!/\/karthik\/trade(\?|$)/.test(from)) redirect('/karthik/trade?err=' + encodeURIComponent('Orders can only be placed from the Karthik view.'));
  const f = (k: string) => String(form.get(k) ?? '');
  const picked = f('news'); // "title|||url" from the list, or empty when pasted
  const [pt, pu] = picked ? picked.split('|||') : ['', ''];
  const r = await placeManualTrade({
    symbol: f('symbol'), notional: Number(f('amount')), thesis: f('thesis'),
    newsTitle: f('newsTitle') || pt, newsUrl: f('newsUrl') || pu,
  });
  redirect(`/karthik/trade?${r.ok ? 'ok' : 'err'}=${encodeURIComponent(r.ok ? r.message : r.error)}`);
}
