import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, Check, ImagePlus, X } from 'lucide-react';

export default function QrTool() {
  const logoInputRef = useRef(null);
  const [text, setText] = useState('https://kora-araclar.vercel.app');
  const [fgColor, setFgColor] = useState('#111111');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [size, setSize] = useState(280);
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [logoName, setLogoName] = useState('');
  const [logoScale, setLogoScale] = useState(22); // % of QR width
  const [logoShape, setLogoShape] = useState('circle'); // 'circle' | 'rounded'
  const [dataUrl, setDataUrl] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [copied, setCopied] = useState(false);

  const handleLogoUpload = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setLogoName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (typeof ev.target?.result === 'string') {
        setLogoDataUrl(ev.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const clearLogo = () => {
    setLogoDataUrl('');
    setLogoName('');
    if (logoInputRef.current) logoInputRef.current.value = '';
  };

  useEffect(() => {
    let cancelled = false;
    const value = text.trim() || 'https://kora-araclar.vercel.app';
    const ecLevel = logoDataUrl ? 'H' : 'M';

    const generate = async () => {
      try {
        const canvas = document.createElement('canvas');
        await QRCode.toCanvas(canvas, value, {
          width: size,
          margin: 2,
          errorCorrectionLevel: ecLevel,
          color: { dark: fgColor, light: bgColor },
        });

        if (logoDataUrl) {
          await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              const ctx = canvas.getContext('2d');
              const logoBox = Math.round((canvas.width * logoScale) / 100);
              const pad = Math.max(4, Math.round(logoBox * 0.12));
              const outerBox = logoBox + pad * 2;
              const ox = (canvas.width - outerBox) / 2;
              const oy = (canvas.height - outerBox) / 2;
              const lx = (canvas.width - logoBox) / 2;
              const ly = (canvas.height - logoBox) / 2;

              // Draw crisp background plate behind logo
              ctx.save();
              ctx.fillStyle = bgColor;
              ctx.beginPath();
              if (logoShape === 'circle') {
                ctx.arc(canvas.width / 2, canvas.height / 2, outerBox / 2, 0, Math.PI * 2);
              } else {
                ctx.roundRect(ox, oy, outerBox, outerBox, Math.max(6, outerBox * 0.18));
              }
              ctx.fill();
              ctx.restore();

              // Clip & draw centered logo/photo (cover fit)
              ctx.save();
              ctx.beginPath();
              if (logoShape === 'circle') {
                ctx.arc(canvas.width / 2, canvas.height / 2, logoBox / 2, 0, Math.PI * 2);
              } else {
                ctx.roundRect(lx, ly, logoBox, logoBox, Math.max(4, logoBox * 0.16));
              }
              ctx.clip();

              const imgRatio = img.width / img.height;
              let drawW = logoBox;
              let drawH = logoBox;
              let drawX = lx;
              let drawY = ly;
              if (imgRatio > 1) {
                drawW = logoBox * imgRatio;
                drawX = lx - (drawW - logoBox) / 2;
              } else if (imgRatio < 1) {
                drawH = logoBox / imgRatio;
                drawY = ly - (drawH - logoBox) / 2;
              }
              ctx.drawImage(img, drawX, drawY, drawW, drawH);
              ctx.restore();
              resolve();
            };
            img.onerror = resolve;
            img.src = logoDataUrl;
          });
        }

        if (!cancelled) {
          setDataUrl(canvas.toDataURL('image/png'));
        }

        const rawSvg = await QRCode.toString(value, {
          type: 'svg',
          margin: 2,
          errorCorrectionLevel: ecLevel,
          color: { dark: fgColor, light: bgColor },
        });

        if (!cancelled) {
          if (logoDataUrl) {
            const viewMatch = rawSvg.match(/viewBox="0 0 (\d+) (\d+)"/);
            const vbSize = viewMatch ? Number(viewMatch[1]) : 33;
            const logoSvgSize = (vbSize * logoScale) / 100;
            const padSvg = logoSvgSize * 0.12;
            const outerSvg = logoSvgSize + padSvg * 2;
            const cx = vbSize / 2;
            const cy = vbSize / 2;
            const lx = cx - logoSvgSize / 2;
            const ly = cy - logoSvgSize / 2;
            const ox = cx - outerSvg / 2;
            const oy = cy - outerSvg / 2;
            const rx = logoShape === 'circle' ? outerSvg / 2 : outerSvg * 0.18;
            const lrx = logoShape === 'circle' ? logoSvgSize / 2 : logoSvgSize * 0.16;

            const overlay = `
  <defs>
    <clipPath id="kora-qr-logo-clip">
      <rect x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" width="${logoSvgSize.toFixed(2)}" height="${logoSvgSize.toFixed(2)}" rx="${lrx.toFixed(2)}" />
    </clipPath>
  </defs>
  <rect x="${ox.toFixed(2)}" y="${oy.toFixed(2)}" width="${outerSvg.toFixed(2)}" height="${outerSvg.toFixed(2)}" rx="${rx.toFixed(2)}" fill="${bgColor}" />
  <image href="${logoDataUrl}" x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" width="${logoSvgSize.toFixed(2)}" height="${logoSvgSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#kora-qr-logo-clip)" />
</svg>`;
            setSvgMarkup(rawSvg.replace('</svg>', overlay));
          } else {
            setSvgMarkup(rawSvg);
          }
        }
      } catch {
        // Ignore transient QR encoding errors
      }
    };

    generate();
    return () => {
      cancelled = true;
    };
  }, [text, fgColor, bgColor, size, logoDataUrl, logoScale, logoShape]);

  const downloadPng = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'kora-qr-kod.png';
    a.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kora-qr-kod.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySvg = async () => {
    if (!svgMarkup) return;
    await navigator.clipboard.writeText(svgMarkup);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="min-w-0 space-y-5 lg:col-span-7">
        <div>
          <label className="font-mono-tech block text-[11px] text-[var(--ink-muted)]">
            BAĞLANTI, METİN VEYA WI-FI BİLGİSİ
          </label>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="https://... veya herhangi bir metin yazın"
            className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-3.5 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              { label: 'Web Sitesi', val: 'https://kora.studio' },
              { label: 'Wi-Fi Şablonu', val: 'WIFI:T:WPA;S:KoraOfis;P:Sifre123;;' },
              { label: 'E-posta', val: 'mailto:merhaba@kora.studio' },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setText(p.val)}
                className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-3.5 py-2.5 text-xs">
            <span>QR Rengi</span>
            <input
              type="color"
              value={fgColor}
              onChange={(e) => setFgColor(e.target.value)}
              className="h-6 w-8 cursor-pointer bg-transparent"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-3.5 py-2.5 text-xs">
            <span>Zemin Rengi</span>
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-6 w-8 cursor-pointer bg-transparent"
            />
          </label>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-3.5 py-2">
            <div className="flex justify-between text-xs">
              <span>Boyut</span>
              <span className="font-mono">{size}px</span>
            </div>
            <input
              type="range"
              min="160"
              max="512"
              step="16"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="mt-1 w-full cursor-pointer accent-[var(--ink-primary)]"
            />
          </div>
        </div>

        {/* Center Logo / Photo Upload */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
              ORTA LOGO / FOTOĞRAF (İSTEĞE BAĞLI)
            </span>
            {logoDataUrl && (
              <span className="font-mono text-[10px] text-emerald-400">
                Hata düzeltme: H (%30)
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3.5 py-2 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]/40"
            >
              <ImagePlus className="h-4 w-4 shrink-0" />
              <span className="max-w-[200px] truncate">
                {logoName ? logoName : 'Logo veya Fotoğraf Seç'}
              </span>
            </button>

            {logoDataUrl && (
              <button
                type="button"
                onClick={clearLogo}
                aria-label="Logoyu kaldır"
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/20"
              >
                <X className="h-3.5 w-3.5" />
                Kaldır
              </button>
            )}

            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleLogoUpload(e.target.files?.[0])}
              className="hidden"
            />
          </div>

          {logoDataUrl && (
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 px-3.5 py-2">
                <div className="flex justify-between text-xs">
                  <span>Logo Boyutu</span>
                  <span className="font-mono">%{logoScale}</span>
                </div>
                <input
                  type="range"
                  min="14"
                  max="28"
                  step="1"
                  value={logoScale}
                  onChange={(e) => setLogoScale(Number(e.target.value))}
                  className="mt-1 w-full cursor-pointer accent-[var(--ink-primary)]"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 px-3.5 py-2 text-xs">
                <span>Çerçeve</span>
                <div className="flex gap-1.5">
                  {[
                    { id: 'circle', label: 'Yuvarlak' },
                    { id: 'rounded', label: 'Kare' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setLogoShape(s.id)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        logoShape === s.id
                          ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                          : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Preview & Downloads */}
      <div className="flex min-w-0 flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6 lg:col-span-5">
        {dataUrl && (
          <img
            src={dataUrl}
            alt="Oluşturulan QR Kod"
            className="h-52 w-52 rounded-xl border border-[var(--border-subtle)] object-contain shadow-lg"
          />
        )}

        <div className="mt-6 flex w-full flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--ink-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-85"
          >
            <Download className="h-3.5 w-3.5" />
            PNG İndir
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-secondary)]"
          >
            <Download className="h-3.5 w-3.5" />
            SVG İndir
          </button>
          <button
            type="button"
            onClick={copySvg}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-secondary)]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Kopyalandı' : 'SVG Kopyala'}
          </button>
        </div>
      </div>
    </div>
  );
}
