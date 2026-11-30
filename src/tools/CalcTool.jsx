import { useState } from 'react';

export default function CalcTool() {
  const [amount, setAmount] = useState(1000);
  const [kdvRate, setKdvRate] = useState(20);
  const [kdvMode, setKdvMode] = useState('excluded'); // 'excluded' | 'included'
  const [px, setPx] = useState(16);

  const numAmount = Number(amount) || 0;
  const net =
    kdvMode === 'excluded' ? numAmount : numAmount / (1 + kdvRate / 100);
  const kdv =
    kdvMode === 'excluded' ? numAmount * (kdvRate / 100) : numAmount - net;
  const gross = kdvMode === 'excluded' ? numAmount + kdv : numAmount;

  const fmt = (val) =>
    val.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* KDV Hesaplayıcı */}
      <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-6 lg:col-span-7">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold">KDV Hesaplayıcı</h3>
          <div className="flex rounded-full border border-[var(--border-subtle)] p-0.5 text-xs">
            {[
              { id: 'excluded', label: 'KDV Hariç' },
              { id: 'included', label: 'KDV Dahil' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setKdvMode(m.id)}
                className={`cursor-pointer rounded-full px-3 py-1 ${
                  kdvMode === m.id
                    ? 'bg-[var(--ink-primary)] font-medium text-[var(--bg-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
              TUTAR (₺)
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 px-3.5 py-2.5 text-sm font-semibold focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div>
            <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
              KDV ORANI
            </label>
            <div className="mt-1.5 flex gap-2">
              {[1, 10, 20].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setKdvRate(rate)}
                  className={`flex-1 cursor-pointer rounded-xl border py-2.5 font-mono text-xs font-semibold ${
                    kdvRate === rate
                      ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  %{rate}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-4 text-center">
          <div>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">MATRAH</span>
            <div className="mt-1 text-base font-semibold">₺{fmt(net)}</div>
          </div>
          <div>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">KDV (%{kdvRate})</span>
            <div className="mt-1 text-base font-semibold">₺{fmt(kdv)}</div>
          </div>
          <div>
            <span className="font-mono text-[10px] text-[var(--ink-muted)]">TOPLAM</span>
            <div className="mt-1 text-base font-semibold text-emerald-400">
              ₺{fmt(gross)}
            </div>
          </div>
        </div>
      </div>

      {/* PX <-> REM Dönüştürücü */}
      <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-6 lg:col-span-5">
        <div>
          <h3 className="text-base font-semibold">PX ↔ REM Dönüştürücü</h3>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Varsayılan kök boyut: 16px = 1rem
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                PX DEĞERİ
              </label>
              <input
                type="number"
                value={px}
                onChange={(e) => setPx(Number(e.target.value) || 0)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 px-3.5 py-2.5 font-mono text-sm font-semibold focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                REM KARŞILIĞI
              </label>
              <div className="mt-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/30 px-3.5 py-2.5 font-mono text-sm font-semibold">
                {(px / 16).toFixed(3).replace(/\.?0+$/, '')} rem
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {[12, 14, 16, 20, 24, 32, 48].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setPx(v)}
              className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-2.5 py-1 font-mono text-[10px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              {v}px
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
