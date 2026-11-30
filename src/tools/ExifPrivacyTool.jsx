import { useRef, useState } from 'react';
import exifr from 'exifr';
import {
  Upload,
  ShieldAlert,
  ShieldCheck,
  MapPin,
  Download,
  Sparkles,
} from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ExifPrivacyTool() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [metaEntries, setMetaEntries] = useState([]);
  const [gps, setGps] = useState(null);
  const [cleanUrl, setCleanUrl] = useState('');
  const [cleanSize, setCleanSize] = useState(0);
  const [loading, setLoading] = useState(false);

  const inspectFile = async (selected) => {
    if (!selected || !selected.type.startsWith('image/')) return;
    setLoading(true);
    setFile(selected);
    setCleanUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });

    const objectUrl = URL.createObjectURL(selected);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });

    try {
      const [parsed, gpsData] = await Promise.all([
        exifr.parse(selected, { tiff: true, exif: true, gps: true, xmp: true }).catch(() => null),
        exifr.gps(selected).catch(() => null),
      ]);

      setGps(gpsData && gpsData.latitude && gpsData.longitude ? gpsData : null);

      if (parsed && typeof parsed === 'object') {
        const entries = Object.entries(parsed)
          .filter(([, v]) => v !== undefined && v !== null && typeof v !== 'object' || v instanceof Date)
          .map(([k, v]) => [
            k,
            v instanceof Date ? v.toLocaleString('tr-TR') : String(v),
          ])
          .slice(0, 32);
        setMetaEntries(entries);
      } else {
        setMetaEntries([]);
      }
    } finally {
      setLoading(false);
    }
  };

  const stripMetadata = () => {
    if (!previewUrl || !file) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext('2d').drawImage(img, 0, 0);
      const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          setCleanSize(blob.size);
          setCleanUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        },
        mime,
        0.95
      );
    };
    img.src = previewUrl;
  };

  const hasMetadata = metaEntries.length > 0 || Boolean(gps);

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* Left: Upload + Privacy Verdict + Strip Action */}
      <div className="min-w-0 space-y-5 lg:col-span-5">
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            inspectFile(e.dataTransfer.files[0]);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-4 py-8 text-center transition-colors hover:border-[var(--ink-primary)]/50 sm:px-6 sm:py-9"
        >
          <Upload className="h-7 w-7 text-[var(--ink-muted)]" />
          <p className="mt-3 max-w-full break-all text-sm font-medium text-[var(--ink-primary)]">
            {file ? file.name : 'Fotoğraf yükleyin veya buraya sürükleyin'}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            JPG, PNG, WebP · EXIF/GPS verisi tarayıcıda incelenir
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={(e) => inspectFile(e.target.files[0])}
            className="hidden"
          />
        </div>

        {file && !loading && (
          <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-5">
            <div className="flex items-start gap-3">
              {gps ? (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              ) : hasMetadata ? (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              ) : (
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              )}
              <div>
                <div className="text-sm font-semibold">
                  {gps
                    ? 'GPS Konum Verisi Tespit Edildi!'
                    : hasMetadata
                    ? `${metaEntries.length} Adet Meta Veri Bulundu`
                    : 'Gizli EXIF / GPS Verisi Yok'}
                </div>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  {gps
                    ? 'Bu fotoğraf çekildiği konumu içeriyor. Paylaşmadan önce temizlemeniz önerilir.'
                    : hasMetadata
                    ? 'Cihaz, yazılım veya tarih bilgileri görsel içinde saklı.'
                    : 'Bu görselde konum veya cihaz meta verisi tespit edilmedi.'}
                </p>
              </div>
            </div>

            {gps && (
              <a
                href={`https://www.google.com/maps?q=${gps.latitude},${gps.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-3.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  Konumu Haritada Gör ({gps.latitude.toFixed(4)}, {gps.longitude.toFixed(4)})
                </span>
              </a>
            )}

            <div className="border-t border-[var(--border-subtle)] pt-4">
              <button
                type="button"
                onClick={stripMetadata}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-85"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                Tüm EXIF &amp; GPS Verilerini Sil
              </button>

              {cleanUrl && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs">
                  <span className="text-emerald-300">
                    Temizlendi ({formatBytes(cleanSize)})
                  </span>
                  <a
                    href={cleanUrl}
                    download={`temiz-${file.name}`}
                    className="inline-flex items-center gap-1 font-semibold text-white underline underline-offset-2"
                  >
                    <Download className="h-3.5 w-3.5" />
                    İndir
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right: Extracted EXIF Table */}
      <div className="min-w-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 sm:p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <span className="font-mono-tech truncate text-[10px] text-[var(--ink-muted)]">
            ÇIKARILAN META VERİLER (EXIF / TIFF / GPS)
          </span>
          {file && (
            <span className="shrink-0 font-mono text-[10px] text-[var(--ink-muted)]">
              {formatBytes(file.size)}
            </span>
          )}
        </div>

        {!file ? (
          <div className="py-16 text-center text-sm text-[var(--ink-muted)] sm:py-20">
            İçindeki gizli kamera, tarih ve GPS bilgilerini görmek için soldan bir fotoğraf seçin.
          </div>
        ) : loading ? (
          <div className="py-16 text-center text-sm text-[var(--ink-muted)] sm:py-20">
            Meta veriler okunuyor...
          </div>
        ) : metaEntries.length === 0 ? (
          <div className="py-16 text-center text-sm text-[var(--ink-muted)] sm:py-20">
            Bu görselde okunabilir EXIF/GPS etiketi bulunamadı.
          </div>
        ) : (
          <div className="mt-3 max-h-80 divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1 text-xs">
            {metaEntries.map(([key, val]) => (
              <div
                key={key}
                className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="shrink-0 font-mono text-[11px] text-[var(--ink-muted)]">
                  {key}
                </span>
                <span className="min-w-0 break-all font-mono text-[var(--ink-primary)] sm:max-w-xs sm:truncate sm:text-right">
                  {val}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
