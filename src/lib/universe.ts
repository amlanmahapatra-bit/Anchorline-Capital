/**
 * The only stocks the system may trade: large, liquid US companies, so that a
 * news-driven market order fills at a fair price. Sector tags allow
 * instructions such as "avoid energy this week".
 */
export interface Stock { symbol: string; name: string; sector: string }

const raw: Array<[string, string, string]> = [
  ['AAPL','Apple','technology'],['MSFT','Microsoft','technology'],['NVDA','NVIDIA','technology'],['AVGO','Broadcom','technology'],
  ['ORCL','Oracle','technology'],['CRM','Salesforce','technology'],['ADBE','Adobe','technology'],['AMD','Advanced Micro Devices','technology'],
  ['INTC','Intel','technology'],['CSCO','Cisco','technology'],['QCOM','Qualcomm','technology'],['TXN','Texas Instruments','technology'],
  ['IBM','IBM','technology'],['NOW','ServiceNow','technology'],['INTU','Intuit','technology'],['MU','Micron','technology'],
  ['AMAT','Applied Materials','technology'],['PANW','Palo Alto Networks','technology'],['SNPS','Synopsys','technology'],['PLTR','Palantir','technology'],
  ['GOOGL','Alphabet','communication'],['META','Meta Platforms','communication'],['NFLX','Netflix','communication'],['DIS','Walt Disney','communication'],
  ['CMCSA','Comcast','communication'],['T','AT&T','communication'],['VZ','Verizon','communication'],['TMUS','T-Mobile US','communication'],
  ['AMZN','Amazon','consumer'],['TSLA','Tesla','consumer'],['HD','Home Depot','consumer'],['MCD',"McDonald's",'consumer'],
  ['NKE','Nike','consumer'],['SBUX','Starbucks','consumer'],['LOW',"Lowe's",'consumer'],['BKNG','Booking Holdings','consumer'],
  ['TGT','Target','consumer'],['COST','Costco','consumer'],['WMT','Walmart','consumer'],['PG','Procter & Gamble','consumer'],
  ['KO','Coca-Cola','consumer'],['PEP','PepsiCo','consumer'],['PM','Philip Morris','consumer'],['MDLZ','Mondelez','consumer'],
  ['JPM','JPMorgan Chase','financials'],['BAC','Bank of America','financials'],['WFC','Wells Fargo','financials'],['GS','Goldman Sachs','financials'],
  ['MS','Morgan Stanley','financials'],['C','Citigroup','financials'],['SCHW','Charles Schwab','financials'],['BLK','BlackRock','financials'],
  ['AXP','American Express','financials'],['V','Visa','financials'],['MA','Mastercard','financials'],['PYPL','PayPal','financials'],
  ['UNH','UnitedHealth','healthcare'],['JNJ','Johnson & Johnson','healthcare'],['LLY','Eli Lilly','healthcare'],['PFE','Pfizer','healthcare'],
  ['MRK','Merck','healthcare'],['ABBV','AbbVie','healthcare'],['TMO','Thermo Fisher','healthcare'],['ABT','Abbott Laboratories','healthcare'],
  ['AMGN','Amgen','healthcare'],['GILD','Gilead Sciences','healthcare'],['BMY','Bristol-Myers Squibb','healthcare'],['CVS','CVS Health','healthcare'],
  ['MRNA','Moderna','healthcare'],['ISRG','Intuitive Surgical','healthcare'],['REGN','Regeneron','healthcare'],['VRTX','Vertex Pharmaceuticals','healthcare'],
  ['XOM','Exxon Mobil','energy'],['CVX','Chevron','energy'],['COP','ConocoPhillips','energy'],['SLB','Schlumberger','energy'],['OXY','Occidental Petroleum','energy'],
  ['BA','Boeing','industrials'],['CAT','Caterpillar','industrials'],['GE','GE Aerospace','industrials'],['HON','Honeywell','industrials'],
  ['UPS','UPS','industrials'],['LMT','Lockheed Martin','industrials'],['RTX','RTX','industrials'],['DE','Deere','industrials'],
  ['F','Ford','consumer'],['GM','General Motors','consumer'],['UBER','Uber','technology'],['ABNB','Airbnb','consumer'],
  ['NEE','NextEra Energy','utilities'],['DUK','Duke Energy','utilities'],['LIN','Linde','materials'],['FCX','Freeport-McMoRan','materials'],
];

export const UNIVERSE: Stock[] = raw.map(([symbol, name, sector]) => ({ symbol, name, sector }));
export const SYMBOLS = new Set(UNIVERSE.map((s) => s.symbol));
export const SECTORS = Array.from(new Set(UNIVERSE.map((s) => s.sector)));
export const sectorOf = (sym: string) => UNIVERSE.find((s) => s.symbol === sym)?.sector;
