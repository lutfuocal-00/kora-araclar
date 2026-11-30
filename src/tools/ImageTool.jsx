import { useRef, useState } from 'react';
import { Upload, Download } from 'lucide-react';

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ImageTool() {
  const inputRef = useRef(null);
  const [originalFile, setOriginalFile] = useState(null);
  const [origDims, setOrigDims] = useState({ w: 0, h: 0 });
  const [quality, setQuality] = useState(80);
  const [maxWidth, setMaxWidth] = useState(1600);
  const [format, setFormat] = useState('image/webp');
  const [outputUrl, setOutputUrl] = useState('');
  const [outputSize, setOutputSize] = useState(0);

  const processImage = (file, q, mw, fmt) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        setOrigDims({ w: img.width, h: img.height });
        const scale = img.width > mw ? mw / img.width : 1;
        const targetW = Math.round(img.width * scale);
        const targetH = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            if (!blob) return;
            setOutputSize(blob.size);
            setOutputUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              return URL.createObjectURL(blob);
            });
          },
          fmt,
          q / 100
        );
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setOriginalFile(file);
    processImage(file, quality, maxWidth, format);
  };

  const reprocess = (q, mw, fmt) => {
    if (originalFile) processImage(originalFile, q, mw, fmt);
  };

  const savings =
    originalFile && outputSize
      ? Math.round(((originalFile.size - outputSize) / originalFile.size) * 100)
      : 0;

  const ext = format === 'image/webp' ? 'webp' : format === 'image/jpeg' ? 'jpg' : 'png';

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-6">
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files[0]);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 px-6 py-10 text-center transition-colors hover:border-[var(--ink-primary)]/50"
        >
          <Upload className="h-7 w-7 text-[var(--ink-muted)]" />
          <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
            {originalFile ? originalFile.name : 'Görsel seçin veya buraya sürükleyin'}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            PNG, JPG veya WebP · Tamamen tarayıcıda işlenir
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={(e) => handleFile(e.target.files[0])}
            className="hidden"
          />
        </div>

        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
          <div>
            <div className="flex justify-between text-xs">
              <span>Kalite</span>
              <span className="font-mono">%{quality}</span>
            </div>
            <input
              type="range"
              min="15"
              max="100"
              value={quality}
              onChange={(e) => {
                const v = Number(e.target.value);
                setQuality(v);
                reprocess(v, maxWidth, format);
              }}
              className="mt-1.5 w-full cursor-pointer accent-[var(--ink-primary)]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <span>Maksimum Genişlik</span>
              <span className="font-mono">{maxWidth}px</span>
            </div>
            <input
              type="range"
              min="400"
              max="3840"
              step="100"
              value={maxWidth}
              onChange={(e) => {
                const v = Number(e.target.value);
                setMaxWidth(v);
                reprocess(quality, v, format);
              }}
              className="mt-1.5 w-full cursor-pointer accent-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <span>Çıktı Formatı</span>
            <div className="flex gap-1.5">
              {[
                { label: 'WebP', val: 'image/webp' },
                { label: 'JPG', val: 'image/jpeg' },
                { label: 'PNG', val: 'image/png' },
              ].map((f) => (
                <button
                  key={f.val}
                  type="button"
                  onClick={() => {
                    setFormat(f.val);
                    reprocess(quality, maxWidth, f.val);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] ${
                    format === f.val
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                      : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Output Summary */}
      <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6 lg:col-span-6">
        {outputUrl ? (
          <>
            <div className="flex items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black/20 p-2">
              <img
                src={outputUrl}
                alt="Sıkıştırılmış önizleme"
                className="max-h-56 rounded-lg object-contain"
              />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="font-mono text-[10px] text-[var(--ink-muted)]">ORİJİNAL</div>
                <div className="mt-1 text-sm font-semibold">{formatBytes(originalFile.size)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="font-mono text-[10px] text-[var(--ink-muted)]">YENİ BOYUT</div>
                <div className="mt-1 text-sm font-semibold">{formatBytes(outputSize)}</div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] p-3">
                <div className="font-mono text-[10px] text-[var(--ink-muted)]">TASARRUF</div>
                <div className="mt-1 text-sm font-semibold text-emerald-400">
                  {savings > 0 ? `%${savings}` : '%0'}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between">
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                Orijinal: {origDims.w}×{origDims.h}px
              </span>
              <a
                href={outputUrl}
                download={`kora-sikistirilmis.${ext}`}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-85"
              >
                <Download className="h-3.5 w-3.5" />
                İndir (.{ext})
              </a>
            </div>
          </>
        ) : (
          <div className="my-auto py-16 text-center text-sm text-[var(--ink-muted)]">
            Sıkıştırma sonuçlarını görmek için soldan bir görsel yükleyin.
          </div>
        )}
      </div>
    </div>
  );
}
