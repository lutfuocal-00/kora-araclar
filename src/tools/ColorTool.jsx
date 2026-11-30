import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function luminance({ r, g, b }) {
  const a = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

function contrastRatio(hex1, hex2) {
  const l1 = luminance(hexToRgb(hex1));
  const l2 = luminance(hexToRgb(hex2));
  const brightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return (brightest + 0.05) / (darkest + 0.05);
}

function adjustHex(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n) => Math.max(0, Math.min(255, n + amount));
  const toHex = (n) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export default function ColorTool() {
  const [fg, setFg] = useState('#F4F4F6');
  const [bg, setBg] = useState('#1153FA');
  const [copiedHex, setCopiedHex] = useState('');

  const ratio = contrastRatio(fg, bg);
  const passAA = ratio >= 4.5;
  const passAAA = ratio >= 7;

  const shades = [-60, -30, 0, 30, 60].map((amt) => adjustHex(bg, amt));

  const copyColor = async (hex) => {
    await navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(''), 1500);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4 text-xs">
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                YAZI RENGİ
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold">{fg}</span>
            </div>
            <input
              type="color"
              value={fg}
              onChange={(e) => setFg(e.target.value.toUpperCase())}
              className="h-9 w-10 cursor-pointer bg-transparent"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4 text-xs">
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                ZEMİN RENGİ
              </span>
              <span className="mt-1 block font-mono text-sm font-semibold">{bg}</span>
            </div>
            <input
              type="color"
              value={bg}
              onChange={(e) => setBg(e.target.value.toUpperCase())}
              className="h-9 w-10 cursor-pointer bg-transparent"
            />
          </label>
        </div>

        {/* Palette Shades */}
        <div>
          <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
            OTOMATİK TON PALETİ (KOPYALAMAK İÇİN TIKLAYIN)
          </p>
          <div className="mt-2.5 grid grid-cols-5 gap-2">
            {shades.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => copyColor(hex)}
                className="group cursor-pointer overflow-hidden rounded-xl border border-[var(--border-subtle)] text-left"
              >
                <div style={{ backgroundColor: hex }} className="h-14 w-full" />
                <div className="flex items-center justify-between bg-[var(--bg-primary)]/70 px-1.5 py-1.5 font-mono text-[9px] sm:px-2 sm:text-[10px]">
                  <span className="truncate">{hex}</span>
                  {copiedHex === hex ? (
                    <Check className="hidden h-3 w-3 shrink-0 text-emerald-400 sm:block" />
                  ) : (
                    <Copy className="hidden h-3 w-3 shrink-0 opacity-50 group-hover:opacity-100 sm:block" />
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live WCAG Preview */}
      <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6 lg:col-span-6">
        <div
          style={{ backgroundColor: bg, color: fg }}
          className="rounded-xl p-6 transition-colors"
        >
          <span className="font-mono text-[10px] uppercase opacity-75">
            Canlı Okunabilirlik Önizlemesi
          </span>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight">
            Kora Araçlar ile yüksek kontrastlı arayüzler.
          </h3>
          <p className="mt-2 text-sm opacity-90">
            Bu metin, seçtiğiniz yazı ve zemin renklerinin WCAG erişilebilirlik
            standartlarına uygunluğunu gösterir.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-[var(--border-subtle)] p-3">
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">KONTRAST</div>
            <div className="mt-1 text-lg font-semibold">{ratio.toFixed(2)}:1</div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] p-3">
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">WCAG AA</div>
            <div className={`mt-1 text-sm font-semibold ${passAA ? 'text-emerald-400' : 'text-rose-400'}`}>
              {passAA ? 'GEÇTİ' : 'YETERSİZ'}
            </div>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] p-3">
            <div className="font-mono text-[10px] text-[var(--ink-muted)]">WCAG AAA</div>
            <div className={`mt-1 text-sm font-semibold ${passAAA ? 'text-emerald-400' : 'text-amber-400'}`}>
              {passAAA ? 'GEÇTİ' : 'SINIRDA'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
