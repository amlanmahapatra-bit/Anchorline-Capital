'use server';
import { redirect } from 'next/navigation';
import { placeManualTrade } from '@/lib/manual';

export async function submitTrade(form: FormData) {
  const f = (k: string) => String(form.get(k) ?? '');
  const picked = f('news'); // "title|||url" from the list, or empty when pasted
  const [pt, pu] = picked ? picked.split('|||') : ['', ''];
  const r = await placeManualTrade({
    symbol: f('symbol'), notional: Number(f('amount')), thesis: f('thesis'),
    newsTitle: f('newsTitle') || pt, newsUrl: f('newsUrl') || pu, pin: f('pin'),
  });
  redirect(`/karthik/trade?${r.ok ? 'ok' : 'err'}=${encodeURIComponent(r.ok ? r.message : r.error)}`);
}
