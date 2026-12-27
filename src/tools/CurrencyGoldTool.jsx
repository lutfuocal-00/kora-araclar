import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  ArrowLeftRight,
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Calculator,
  Search,
  LineChart,
} from 'lucide-react';
import { PeakChart } from '../components/ui/PeakChart';
import { useLanguage } from '../utils/i18n.jsx';

function fmtTry(num, digits = 2) {
  return Number(num || 0).toLocaleString('tr-TR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export default function CurrencyGoldTool({ themeAccent = '#f59e0b' }) {
  const { L } = useLanguage();
  const [data, setData] = useState({
    currencies: [],
    metals: [],
    updatedAt: '',
    source: '',
  });
  const [loading, setLoading] = useState(true);
  const [liveStream, setLiveStream] = useState(true);
  const [ticks, setTicks] = useState({}); // { [code]: 'up' | 'down' }
  const [historyMap, setHistoryMap] = useState({}); // { [code]: number[] }
  const prevSellRef = useRef({});
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'currency' | 'metal'
  const [search, setSearch] = useState('');

  // Converter state
  const [amount, setAmount] = useState('100');
  const [fromCode, setFromCode] = useState('USD');
  const [toCode, setToCode] = useState('TRY');
  const [rateType, setRateType] = useState('sell'); // 'sell' | 'buy'

  // Multi-item basket calculator
  const [basket, setBasket] = useState([
    { id: 'b1', qty: '100', code: 'USD' },
    { id: 'b2', qty: '1', code: 'CEYREK' },
  ]);
  const [mainTab, setMainTab] = useState('rates'); // 'rates' | 'chart' | 'tools'
  const [calcTab, setCalcTab] = useState('converter'); // 'converter' | 'basket'
  const [selectedChartCode, setSelectedChartCode] = useState('USD');
  const [chartPeriod, setChartPeriod] = useState('Canlı Akış');
  const [chartWidth, setChartWidth] = useState(() =>
    typeof window !== 'undefined' ? Math.max(260, Math.min(360, window.innerWidth - 76)) : 340
  );

  useEffect(() => {
    const onResize = () => {
      setChartWidth(Math.max(260, Math.min(360, window.innerWidth - 76)));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const loadRates = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/rates', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json?.error || 'Kurlar alınamadı.');
      }
      const nextCurrencies = json.currencies || [];
      const nextMetals = json.metals || [];
      const nextTicks = {};
      const nextPrev = { ...prevSellRef.current };

      for (const item of [...nextCurrencies, ...nextMetals]) {
        const oldVal = nextPrev[item.code];
        if (oldVal !== undefined && item.sell !== oldVal) {
          nextTicks[item.code] = item.sell > oldVal ? 'up' : 'down';
        }
        nextPrev[item.code] = item.sell;
      }
      prevSellRef.current = nextPrev;
      if (Object.keys(nextTicks).length > 0) {
        setTicks(nextTicks);
        setTimeout(() => setTicks({}), 1200);
      }

      setData({
        currencies: nextCurrencies,
        metals: nextMetals,
        updatedAt: json.updatedAt || '',
        source: json.source || '',
      });
      setHistoryMap((prev) => {
        const next = { ...prev };
        for (const item of [...nextCurrencies, ...nextMetals]) {
          const arr = Array.isArray(next[item.code]) ? next[item.code] : [];
          next[item.code] = [...arr, item.sell].slice(-12);
        }
        return next;
      });
    } catch (err) {
      if (!silent) setError(err?.message || 'Canlı kur verisi alınamadı.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRates(false);
  }, [loadRates]);

  useEffect(() => {
    if (!liveStream) return;
    const id = setInterval(() => {
      loadRates(true);
    }, 5000);
    return () => clearInterval(id);
  }, [liveStream, loadRates]);

  // All convertible items in TRY terms (exclude USD-quoted ONS from direct TRY map unless converted)
  const unitMap = useMemo(() => {
    const map = {
      TRY: { code: 'TRY', name: 'Türk Lirası (TRY)', buy: 1, sell: 1 },
    };
    const usdItem = data.currencies.find((c) => c.code === 'USD');
    const usdRate = usdItem?.sell || 1;

    for (const c of data.currencies) {
      map[c.code] = c;
    }
    for (const m of data.metals) {
      map[m.code] = m.isUsd
        ? { ...m, buy: m.buy * usdRate, sell: m.sell * usdRate }
        : m;
    }
    return map;
  }, [data]);

  const convertibleList = useMemo(() => Object.values(unitMap), [unitMap]);

  const convertedValue = useMemo(() => {
    const qty = parseFloat(String(amount).replace(',', '.'));
    if (!Number.isFinite(qty)) return 0;
    const fromItem = unitMap[fromCode];
    const toItem = unitMap[toCode];
    if (!fromItem || !toItem) return 0;
    const fromPrice = rateType === 'buy' ? fromItem.buy : fromItem.sell;
    const toPrice = rateType === 'buy' ? toItem.buy : toItem.sell;
    if (!toPrice) return 0;
    return (qty * fromPrice) / toPrice;
  }, [amount, fromCode, toCode, rateType, unitMap]);

  const basketTotalTry = useMemo(() => {
    return basket.reduce((sum, row) => {
      const q = parseFloat(String(row.qty).replace(',', '.'));
      const item = unitMap[row.code];
      if (!Number.isFinite(q) || !item) return sum;
      const price = rateType === 'buy' ? item.buy : item.sell;
      return sum + q * price;
    }, 0);
  }, [basket, unitMap, rateType]);

  const displayedCards = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');
    const combined =
      filter === 'currency'
        ? data.currencies
        : filter === 'metal'
          ? data.metals
          : [...data.metals.slice(0, 5), ...data.currencies];
    if (!q) return combined;
    return [...data.currencies, ...data.metals].filter(
      (item) =>
        item.name.toLocaleLowerCase('tr-TR').includes(q) ||
        item.code.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [data, filter, search]);

  return (
    <div className="w-full max-w-full space-y-6 overflow-x-hidden">
      {/* Top Status + Refresh */}
      <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
          <button
            type="button"
            onClick={() => setLiveStream((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 transition-colors ${
              liveStream
                ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-400'
                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                liveStream ? 'animate-pulse bg-emerald-400' : 'bg-neutral-500'
              }`}
            />
            <span>{liveStream ? 'Canlı Akış (5 sn)' : 'Canlı Akış Duraklatıldı'}</span>
          </button>
          {data.updatedAt && (
            <span className="font-mono-tech text-[11px]">
              Son: {data.updatedAt} ({data.source || '—'})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-[var(--border-subtle)] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setRateType('sell')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-medium ${
                rateType === 'sell'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Satış
            </button>
            <button
              type="button"
              onClick={() => setRateType('buy')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-medium ${
                rateType === 'buy'
                  ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Alış
            </button>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadRates}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/45 disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Main 2-Tab Switcher: Canlı Kurlar vs Çevirici & Sepet */}
      <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1">
        <button
          type="button"
          onClick={() => setMainTab('rates')}
          className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
            mainTab === 'rates'
              ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Canlı Kurlar
        </button>
        <button
          type="button"
          onClick={() => setMainTab('chart')}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
            mainTab === 'chart'
              ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <LineChart className="h-3.5 w-3.5" />
          <span>Grafik &amp; Takip</span>
        </button>
        <button
          type="button"
          onClick={() => setMainTab('tools')}
          className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
            mainTab === 'tools'
              ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
              : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
          }`}
        >
          Çevirici &amp; Sepet
        </button>
      </div>

      {mainTab === 'chart' && (() => {
        const allItems = [
          ...data.currencies.map((c) => ({ ...c, kind: 'currency' })),
          ...data.metals.map((m) => ({ ...m, kind: 'metal' })),
        ];
        const activeItem =
          allItems.find((x) => x.code === selectedChartCode) ||
          allItems[0] || {
            code: 'USD',
            name: 'Amerikan Doları',
            buy: 0,
            sell: 0,
            change: 0,
            kind: 'currency',
          };
        const isUp = Number(activeItem.change || 0) >= 0;
        const isUsd = activeItem.isUsd;
        const suffix = isUsd ? ' $' : ' ₺';
        const decimals = activeItem.sell < 10 ? 4 : 2;
        const openVal =
          activeItem.change !== 0
            ? activeItem.sell / (1 + activeItem.change / 100)
            : activeItem.sell;
        const livePts = historyMap[activeItem.code] || [];
        const baseLive =
          livePts.length >= 2
            ? livePts
            : [openVal, (openVal + activeItem.sell) / 2, activeItem.sell];

        const buildTrend = (count, spreadPct) => {
          const seed = activeItem.code
            .split('')
            .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
          return Array.from({ length: count }, (_, idx) => {
            if (idx === count - 1) return activeItem.sell;
            const t = idx / Math.max(1, count - 1);
            const anchor = openVal + (activeItem.sell - openVal) * t;
            const wave = Math.sin((idx + 1) * 1.15 + seed * 0.2) * spreadPct * activeItem.sell;
            return Math.max(0.0001, Number((anchor + wave * (1 - t * 0.65)).toFixed(decimals)));
          });
        };

        const chartSeries =
          chartPeriod === 'Canlı Akış'
            ? baseLive
            : chartPeriod === 'Haftalık'
              ? buildTrend(7, 0.006)
              : buildTrend(16, 0.014);

        const chartLabels =
          chartPeriod === 'Canlı Akış'
            ? chartSeries.map((_, i) =>
                i === chartSeries.length - 1 ? 'Şimdi' : `Tik ${i + 1}`
              )
            : chartPeriod === 'Haftalık'
              ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Bugün']
              : chartSeries.map((_, i) =>
                  i === chartSeries.length - 1 ? 'Bugün' : `${chartSeries.length - i}g önce`
                );

        const accentColor = /^#[0-9a-fA-F]{6}$/.test(String(themeAccent || ''))
          ? themeAccent
          : '#f59e0b';
        const spread = Math.max(0, Number(activeItem.sell || 0) - Number(activeItem.buy || 0));

        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 sm:p-6 lg:col-span-5">
              <PeakChart
                width={chartWidth}
                accent={accentColor}
                data={chartSeries}
                labels={chartLabels}
                value={Number(activeItem.sell || 0)}
                valueSuffix={suffix}
                decimals={decimals}
                locale="tr-TR"
                title={`${activeItem.name} (${activeItem.code})`}
                caption={`Günlük değişim: ${isUp ? '+' : ''}%${Number(activeItem.change || 0).toFixed(2)}`}
                updatedText={liveStream ? 'Canlı · 5sn akış' : 'Manuel yenileme'}
                trend={isUp ? 'up' : 'down'}
                periods={['Canlı Akış', 'Haftalık', 'Aylık']}
                period={chartPeriod}
                onPeriodChange={setChartPeriod}
                formatValue={(v) => `${fmtTry(v, decimals)}${suffix}`}
              />
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                      VARLIK SEÇİMİ
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                      {activeItem.name} ({activeItem.code})
                    </h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-tech text-xs font-semibold ${
                      isUp
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-rose-500/15 text-rose-400'
                    }`}
                  >
                    {isUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    %{Math.abs(Number(activeItem.change || 0)).toFixed(2)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {allItems.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setSelectedChartCode(item.code)}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                        item.code === activeItem.code
                          ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {item.code}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-4 font-mono-tech text-xs">
                  <div>
                    <span className="block text-[10px] text-[var(--ink-muted)]">ALIŞ</span>
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {fmtTry(activeItem.buy, decimals)}
                      {suffix}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--ink-muted)]">SATIŞ</span>
                    <span className="text-sm font-semibold text-emerald-400">
                      {fmtTry(activeItem.sell, decimals)}
                      {suffix}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--ink-muted)]">MAKAS</span>
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {fmtTry(spread, decimals)}
                      {suffix}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-5">
                <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                  HIZLI İZLEME LİSTESİ
                </span>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {['USD', 'EUR', 'GBP', 'GA', 'CEYREK', 'ONS']
                    .map((code) => allItems.find((x) => x.code === code))
                    .filter(Boolean)
                    .map((item) => {
                      const up = Number(item.change || 0) >= 0;
                      const itemSuffix = item.isUsd ? ' $' : ' ₺';
                      const itemDec = item.sell < 10 ? 4 : 2;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => setSelectedChartCode(item.code)}
                          className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                            item.code === activeItem.code
                              ? 'border-[var(--ink-primary)]/50 bg-[var(--bg-secondary)]/80'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 hover:border-[var(--ink-primary)]/30'
                          }`}
                        >
                          <div>
                            <div className="text-xs font-semibold text-[var(--ink-primary)]">
                              {item.code}
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)]">{item.name}</div>
                          </div>
                          <div className="text-right font-mono-tech">
                            <div className="text-xs font-semibold text-[var(--ink-primary)]">
                              {fmtTry(item.sell, itemDec)}
                              {itemSuffix}
                            </div>
                            <div className={`text-[10px] ${up ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {up ? '+' : ''}%{Number(item.change || 0).toFixed(2)}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
                <p className="mt-3 text-[11px] text-[var(--ink-muted)]">
                  Canlı Akış oturum boyunca 5 saniyede bir gelen gerçek tikleri gösterir; Haftalık ve Aylık görünümleri günlük değişim bazlı trend eğrisi sunar. Grafik üzerinde gezinerek nokta değerlerini okuyabilirsin.
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {mainTab === 'tools' && (
      <>
      {/* Mobile Tab Switcher (Converter / Basket) */}
      <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setCalcTab('converter')}
          className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            calcTab === 'converter'
              ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
              : 'text-[var(--ink-muted)]'
          }`}
        >
          Çevirici
        </button>
        <button
          type="button"
          onClick={() => setCalcTab('basket')}
          className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            calcTab === 'basket'
              ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
              : 'text-[var(--ink-muted)]'
          }`}
        >
          Sepet ({basket.length})
        </button>
      </div>

      {/* Converter + Basket Calculator */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        {/* Quick Converter */}
        <div className={`min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4 lg:col-span-6 ${calcTab === 'converter' ? 'block' : 'hidden lg:block'}`}>
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
            <ArrowLeftRight className="h-4 w-4 shrink-0" />
            <span>Anlık Döviz &amp; Altın Çevirici</span>
          </div>

          <div className="grid min-w-0 gap-3 sm:grid-cols-12 sm:items-center">
            <div className="min-w-0 space-y-2 sm:col-span-5">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono-tech w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
              <select
                value={fromCode}
                onChange={(e) => setFromCode(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
              >
                {convertibleList.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-center sm:col-span-2">
              <button
                type="button"
                onClick={() => {
                  setFromCode(toCode);
                  setToCode(fromCode);
                }}
                aria-label="Birimleri değiştir"
                className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2.5 text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/45"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            </div>

            <div className="min-w-0 space-y-2 sm:col-span-5">
              <div className="font-mono-tech w-full min-w-0 truncate rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-sm font-semibold text-emerald-300">
                {fmtTry(convertedValue, convertedValue < 10 ? 4 : 2)}
              </div>
              <select
                value={toCode}
                onChange={(e) => setToCode(e.target.value)}
                className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
              >
                {convertibleList.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Multi-Asset Portfolio Calculator */}
        <div className={`min-w-0 space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4 lg:col-span-6 ${calcTab === 'basket' ? 'block' : 'hidden lg:block'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
              <Calculator className="h-4 w-4" />
              <span>Çoklu Sepet Hesaplayıcı</span>
            </div>
            <button
              type="button"
              onClick={() =>
                setBasket((prev) => [
                  ...prev,
                  { id: `b-${Date.now()}`, qty: '1', code: 'GA' },
                ])
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-white/10"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{L('Kalem Ekle', 'Add Item')}</span>
            </button>
          </div>

          <div className="max-h-36 space-y-2 overflow-y-auto pr-1">
            {basket.map((row) => (
              <div key={row.id} className="flex min-w-0 items-center gap-2">
                <input
                  type="number"
                  value={row.qty}
                  onChange={(e) =>
                    setBasket((prev) =>
                      prev.map((r) => (r.id === row.id ? { ...r, qty: e.target.value } : r))
                    )
                  }
                  className="font-mono-tech w-18 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-2 py-1.5 text-xs text-[var(--ink-primary)] sm:w-24 sm:px-2.5"
                />
                <select
                  value={row.code}
                  onChange={(e) =>
                    setBasket((prev) =>
                      prev.map((r) => (r.id === row.id ? { ...r, code: e.target.value } : r))
                    )
                  }
                  className="min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1.5 text-xs text-[var(--ink-primary)] sm:px-2.5"
                >
                  {convertibleList
                    .filter((x) => x.code !== 'TRY')
                    .map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.name}
                      </option>
                    ))}
                </select>
                {basket.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setBasket((prev) => prev.filter((r) => r.id !== row.id))}
                    aria-label="Satırı sil"
                    className="cursor-pointer rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
            <span className="text-xs text-[var(--ink-muted)]">Toplam Değer ({rateType === 'buy' ? 'Alış' : 'Satış'}):</span>
            <span className="font-mono-tech text-base font-bold text-emerald-400">
              {fmtTry(basketTotalTry)} ₺
            </span>
          </div>
        </div>
      </div>
      </>
      )}

      {mainTab === 'rates' && (
      <>
      {/* Filter & Search Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'Öne Çıkanlar' },
            { id: 'metal', label: 'Altın & Gümüş' },
            { id: 'currency', label: 'Tüm Dövizler' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium ${
                filter === tab.id
                  ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ara... (Dolar, Çeyrek, Euro)"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 py-2 pr-3 pl-8 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[var(--ink-primary)] focus:outline-none"
          />
        </div>
      </div>

      {/* Live Rates Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {displayedCards.map((item) => {
          const isUp = item.change >= 0;
          const tick = ticks[item.code];
          const prefix = item.isUsd ? '$' : '';
          const suffix = item.isUsd ? '' : ' ₺';
          return (
            <div
              key={item.code}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors duration-300 ${
                tick === 'up'
                  ? 'border-emerald-400/60 bg-emerald-500/12'
                  : tick === 'down'
                    ? 'border-rose-400/60 bg-rose-500/12'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 hover:border-[var(--ink-primary)]/30'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono-tech text-[10px] tracking-wider text-[var(--ink-muted)] uppercase">
                    {item.code}
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    {item.name}
                  </h3>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono-tech text-[10px] font-semibold ${
                      isUp
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-rose-500/15 text-rose-400'
                    }`}
                  >
                    {isUp ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    <span>%{Math.abs(item.change).toFixed(2)}</span>
                  </span>
                  {(() => {
                    const rawPts = historyMap[item.code] || [];
                    const openVal =
                      item.change !== 0 ? item.sell / (1 + item.change / 100) : item.sell;
                    const pts =
                      rawPts.length >= 2
                        ? rawPts
                        : [openVal, (openVal + item.sell) / 2, item.sell];
                    const min = Math.min(...pts);
                    const max = Math.max(...pts);
                    const span = max - min || 1;
                    const poly = pts
                      .map((v, idx) => {
                        const x = (idx / Math.max(1, pts.length - 1)) * 52;
                        const y = 14 - ((v - min) / span) * 11;
                        return `${x.toFixed(1)},${y.toFixed(1)}`;
                      })
                      .join(' ');
                    return (
                      <svg
                        width="54"
                        height="16"
                        viewBox="0 0 54 16"
                        aria-hidden="true"
                        className="overflow-visible"
                      >
                        <polyline
                          fill="none"
                          stroke={isUp ? '#34d399' : '#fb7185'}
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points={poly}
                        />
                      </svg>
                    );
                  })()}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 font-mono-tech text-xs">
                <div>
                  <span className="block text-[10px] text-[var(--ink-muted)]">ALIŞ</span>
                  <span className="font-semibold text-[var(--ink-primary)]">
                    {prefix}
                    {fmtTry(item.buy, item.buy < 10 ? 4 : 2)}
                    {suffix}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] text-[var(--ink-muted)]">SATIŞ</span>
                  <span className="font-semibold text-emerald-400">
                    {prefix}
                    {fmtTry(item.sell, item.sell < 10 ? 4 : 2)}
                    {suffix}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedChartCode(item.code);
                  setMainTab('chart');
                }}
                className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 py-1.5 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-primary)]/40 hover:text-[var(--ink-primary)]"
              >
                <LineChart className="h-3.5 w-3.5" />
                <span>Grafikte Aç</span>
              </button>
            </div>
          );
        })}
      </div>
      </>
      )}
    </div>
  );
}
