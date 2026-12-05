import { checkRateLimit, getClientIp, hashIp } from './_lib/store.js';

function parseTrNumber(raw) {
  if (typeof raw === 'number') return raw;
  if (!raw || typeof raw !== 'string') return 0;
  const cleaned = raw.replace(/[$€£₺%\s]/g, '').replace(/\./g, '').replace(',', '.');
  const num = parseFloat(cleaned);
  return Number.isFinite(num) ? num : 0;
}

const CURRENCY_DEFS = [
  { key: 'USD', code: 'USD', name: 'Amerikan Doları', symbol: '$' },
  { key: 'EUR', code: 'EUR', name: 'Euro', symbol: '€' },
  { key: 'GBP', code: 'GBP', name: 'İngiliz Sterlini', symbol: '£' },
  { key: 'CHF', code: 'CHF', name: 'İsviçre Frangı', symbol: 'CHF' },
  { key: 'CAD', code: 'CAD', name: 'Kanada Doları', symbol: 'C$' },
  { key: 'AUD', code: 'AUD', name: 'Avustralya Doları', symbol: 'A$' },
  { key: 'JPY', code: 'JPY', name: 'Japon Yeni', symbol: '¥' },
  { key: 'SAR', code: 'SAR', name: 'Suudi Arabistan Riyali', symbol: 'SAR' },
  { key: 'AED', code: 'AED', name: 'BAE Dirhemi', symbol: 'AED' },
  { key: 'RUB', code: 'RUB', name: 'Rus Rublesi', symbol: '₽' },
  { key: 'CNY', code: 'CNY', name: 'Çin Yuanı', symbol: '¥' },
  { key: 'AZN', code: 'AZN', name: 'Azerbaycan Manatı', symbol: '₼' },
];

const METAL_DEFS = [
  { key: 'gram-altin', code: 'GA', name: 'Gram Altın', unit: 'gr' },
  { key: 'ceyrek-altin', code: 'CEYREK', name: 'Çeyrek Altın', unit: 'adet' },
  { key: 'yarim-altin', code: 'YARIM', name: 'Yarım Altın', unit: 'adet' },
  { key: 'tam-altin', code: 'TAM', name: 'Tam Altın', unit: 'adet' },
  { key: 'cumhuriyet-altini', code: 'CUMHURIYET', name: 'Cumhuriyet Altını', unit: 'adet' },
  { key: 'ata-altin', code: 'ATA', name: 'Ata Altın', unit: 'adet' },
  { key: '22-ayar-bilezik', code: '22AYAR', name: '22 Ayar Bilezik (gr)', unit: 'gr' },
  { key: 'gumus', code: 'GUMUS', name: 'Gümüş (gr)', unit: 'gr' },
  { key: 'ons', code: 'ONS', name: 'Ons Altın (USD)', unit: 'USD', isUsd: true },
];

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const ipHash = hashIp(getClientIp(req));
  const rl = await checkRateLimit(`rates:${ipHash}`, 60, 60);
  if (!rl.allowed) {
    return res.status(429).json({ ok: false, error: 'Çok fazla istek. Lütfen kısa süre sonra tekrar deneyin.' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');

  const [truncgilRes, binanceRes] = await Promise.allSettled([
    fetch('https://finans.truncgil.com/today.json', {
      headers: { Accept: 'application/json', 'User-Agent': 'KoraAraclar/1.0' },
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(
      'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22USDTTRY%22,%22EURUSDT%22,%22PAXGUSDT%22%5D'
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  const truncgil = truncgilRes.status === 'fulfilled' ? truncgilRes.value : null;
  const binanceArr = binanceRes.status === 'fulfilled' ? binanceRes.value : null;

  const liveMap = {};
  if (Array.isArray(binanceArr)) {
    for (const item of binanceArr) {
      liveMap[item.symbol] = {
        bid: parseFloat(item.bidPrice) || parseFloat(item.lastPrice) || 0,
        ask: parseFloat(item.askPrice) || parseFloat(item.lastPrice) || 0,
        last: parseFloat(item.lastPrice) || 0,
        change: parseFloat(item.priceChangePercent) || 0,
      };
    }
  }

  const nowTr = new Date().toLocaleTimeString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (truncgil) {
    const currencies = CURRENCY_DEFS.map((def) => {
      const entry = truncgil[def.key];
      if (!entry) return null;
      return {
        ...def,
        type: 'currency',
        buy: parseTrNumber(entry['Alış']),
        sell: parseTrNumber(entry['Satış']),
        change: parseTrNumber(entry['Değişim']),
      };
    }).filter((x) => x && x.sell > 0);

    const metals = METAL_DEFS.map((def) => {
      const entry = truncgil[def.key];
      if (!entry) return null;
      return {
        ...def,
        type: 'metal',
        buy: parseTrNumber(entry['Alış']),
        sell: parseTrNumber(entry['Satış']),
        change: parseTrNumber(entry['Değişim']),
      };
    }).filter((x) => x && x.sell > 0);

    // Overlay real-time second-by-second ticks from Binance for USD, EUR, ONS, and Gram Gold
    const usdtTry = liveMap.USDTTRY;
    const eurUsdt = liveMap.EURUSDT;
    const paxgUsdt = liveMap.PAXGUSDT;

    if (usdtTry?.ask > 0) {
      const usdItem = currencies.find((c) => c.code === 'USD');
      if (usdItem) {
        usdItem.buy = usdtTry.bid;
        usdItem.sell = usdtTry.ask;
        usdItem.change = usdtTry.change;
      }
      if (eurUsdt?.ask > 0) {
        const eurItem = currencies.find((c) => c.code === 'EUR');
        if (eurItem) {
          eurItem.buy = Number((eurUsdt.bid * usdtTry.bid).toFixed(4));
          eurItem.sell = Number((eurUsdt.ask * usdtTry.ask).toFixed(4));
          eurItem.change = Number((eurUsdt.change + usdtTry.change).toFixed(2));
        }
      }
      if (paxgUsdt?.ask > 0) {
        const onsItem = metals.find((m) => m.code === 'ONS');
        if (onsItem) {
          onsItem.buy = paxgUsdt.bid;
          onsItem.sell = paxgUsdt.ask;
          onsItem.change = paxgUsdt.change;
        }
        const gaItem = metals.find((m) => m.code === 'GA');
        if (gaItem) {
          gaItem.buy = Number(((paxgUsdt.bid * usdtTry.bid) / 31.1034768).toFixed(2));
          gaItem.sell = Number(((paxgUsdt.ask * usdtTry.ask) / 31.1034768).toFixed(2));
          gaItem.change = Number((paxgUsdt.change + usdtTry.change).toFixed(2));
        }
      }
    }

    if (currencies.length > 0) {
      return res.status(200).json({
        ok: true,
        source: usdtTry?.ask > 0 ? 'Canlı Piyasa + Truncgil' : 'Truncgil Finans',
        updatedAt: nowTr,
        currencies,
        metals,
      });
    }
  }

  try {
    const resp = await fetch('https://open.er-api.com/v6/latest/TRY');
    if (resp.ok) {
      const data = await resp.json();
      const rates = data?.rates || {};
      const currencies = CURRENCY_DEFS.map((def) => {
        const r = rates[def.code];
        if (!r || r <= 0) return null;
        const tryVal = 1 / r;
        return {
          ...def,
          type: 'currency',
          buy: tryVal,
          sell: tryVal,
          change: 0,
        };
      }).filter(Boolean);

      return res.status(200).json({
        ok: true,
        source: 'ExchangeRate-API',
        updatedAt: nowTr,
        currencies,
        metals: [],
      });
    }
  } catch {
    // Ignore
  }

  return res.status(502).json({
    ok: false,
    error: 'Canlı kur verileri şu anda alınamadı.',
  });
}
