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

  res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');

  try {
    const resp = await fetch('https://finans.truncgil.com/today.json', {
      headers: { Accept: 'application/json', 'User-Agent': 'KoraAraclar/1.0' },
    });
    if (resp.ok) {
      const data = await resp.json();
      const currencies = CURRENCY_DEFS.map((def) => {
        const entry = data[def.key];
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
        const entry = data[def.key];
        if (!entry) return null;
        return {
          ...def,
          type: 'metal',
          buy: parseTrNumber(entry['Alış']),
          sell: parseTrNumber(entry['Satış']),
          change: parseTrNumber(entry['Değişim']),
        };
      }).filter((x) => x && x.sell > 0);

      if (currencies.length > 0) {
        return res.status(200).json({
          ok: true,
          source: 'Truncgil Finans',
          updatedAt: data.Update_Date || new Date().toISOString(),
          currencies,
          metals,
        });
      }
    }
  } catch {
    // Fall through to backup provider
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
        updatedAt: data.time_last_update_utc || new Date().toISOString(),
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
