const ET = 'America/New_York';
const IST = 'Asia/Kolkata';

function parts(d: Date, tz: string) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(d)) o[p.type] = p.value;
  return { date: `${o.year}-${o.month}-${o.day}`, minutes: (Number(o.hour) % 24) * 60 + Number(o.minute) };
}

export const etDate = (d = new Date()) => parts(d, ET).date;
export const etMinutes = (d = new Date()) => parts(d, ET).minutes;
export const istDate = (d = new Date()) => parts(d, IST).date;

export function fmtIST(d: Date | string | null | undefined): string {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', { timeZone: IST, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) + ' IST';
}

export const todayUTC = () => new Date().toISOString().slice(0, 10);
