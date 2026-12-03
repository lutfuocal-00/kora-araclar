import { useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import PdfEditorPanel from './PdfEditorPanel';
import {
  FileText,
  Upload,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Scissors,
  Layers,
  Download,
  ShieldCheck,
  AlertCircle,
  Check,
  ZoomIn,
  X,
  PenTool,
  Image as ImageIcon,
} from 'lucide-react';

async function renderPdfThumbnails(bytes, onThumb) {
  try {
    const [pdfjsLib, workerMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
    const pdf = await loadingTask.promise;
    const limit = Math.min(pdf.numPages, 60);

    for (let pageNum = 1; pageNum <= limit; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(0.45, 220 / Math.max(baseViewport.width, 1));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      onThumb(pageNum, dataUrl);
    }
  } catch {
    // Fallback gracefully to numbered cards if thumbnail rendering fails
  }
}

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function downloadBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function parsePageRanges(input, maxPage) {
  const pages = new Set();
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startRaw, endRaw] = part.split('-').map((n) => parseInt(n.trim(), 10));
      if (Number.isNaN(startRaw) || Number.isNaN(endRaw)) continue;
      const start = Math.max(1, Math.min(startRaw, endRaw));
      const end = Math.min(maxPage, Math.max(startRaw, endRaw));
      for (let p = start; p <= end; p++) pages.add(p);
    } else {
      const p = parseInt(part, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= maxPage) pages.add(p);
    }
  }
  return Array.from(pages).sort((a, b) => a - b);
}

export default function PdfTool() {
  const mergeInputRef = useRef(null);
  const singleInputRef = useRef(null);

  const [mode, setMode] = useState('merge'); // 'merge' | 'pages' | 'split'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Merge state
  const [mergeFiles, setMergeFiles] = useState([]); // { id, name, size, pageCount, bytes }

  // Single PDF state (pages & split)
  const [singlePdf, setSinglePdf] = useState(null); // { name, size, pageCount, bytes }
  const [thumbs, setThumbs] = useState({}); // { [pageNum]: dataUrl }
  const [previewPage, setPreviewPage] = useState(null); // { pageNum, src }
  const [removedPages, setRemovedPages] = useState(new Set()); // 1-based page numbers to remove
  const [rangeText, setRangeText] = useState('1-2');
  const [splitChunkSize, setSplitChunkSize] = useState(1);
  const [splitOutputs, setSplitOutputs] = useState([]); // { name, bytes, pageLabel }
  const imgInputRef = useRef(null);
  const [imgFiles, setImgFiles] = useState([]); // { id, name, size, type, url, bytes }

  const handleAddMergeFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (!files.length) return;
    setError('');
    setStatusMsg('');
    setBusy(true);

    try {
      const loaded = [];
      for (const f of files) {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const doc = await PDFDocument.load(bytes);
        loaded.push({
          id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 7)}`,
          name: f.name,
          size: f.size,
          pageCount: doc.getPageCount(),
          bytes,
        });
      }
      setMergeFiles((prev) => [...prev, ...loaded]);
    } catch {
      setError('Bazı PDF dosyaları okunamadı (şifreli veya bozuk olabilir).');
    } finally {
      setBusy(false);
    }
  };

  const moveMergeFile = (idx, dir) => {
    setMergeFiles((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const removeMergeFile = (id) => {
    setMergeFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMergeDownload = async () => {
    if (mergeFiles.length < 2) {
      setError('Birleştirmek için en az 2 PDF ekleyin.');
      return;
    }
    setError('');
    setStatusMsg('');
    setBusy(true);

    try {
      const merged = await PDFDocument.create();
      for (const item of mergeFiles) {
        const src = await PDFDocument.load(item.bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const outBytes = await merged.save();
      downloadBytes(outBytes, 'kora-birlesik.pdf');
      setStatusMsg(
        `${mergeFiles.length} PDF (${merged.getPageCount()} sayfa) birleştirildi ve indirildi.`
      );
    } catch {
      setError('PDF birleştirme sırasında hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSinglePdf = async (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Lütfen geçerli bir PDF dosyası seçin.');
      return;
    }
    setError('');
    setStatusMsg('');
    setSplitOutputs([]);
    setBusy(true);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(bytes);
      const count = doc.getPageCount();
      setSinglePdf({
        name: file.name,
        size: file.size,
        pageCount: count,
        bytes,
      });
      setThumbs({});
      setPreviewPage(null);
      setRemovedPages(new Set());
      setRangeText(count >= 2 ? `1-${Math.min(2, count)}` : '1');

      renderPdfThumbnails(bytes, (pageNum, dataUrl) => {
        setThumbs((prev) => ({ ...prev, [pageNum]: dataUrl }));
      });
    } catch {
      setError('PDF açılamadı (şifreli veya bozuk olabilir).');
    } finally {
      setBusy(false);
    }
  };

  const toggleRemovePage = (pageNum) => {
    setRemovedPages((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) next.delete(pageNum);
      else next.add(pageNum);
      return next;
    });
  };

  const handleDownloadWithoutRemoved = async () => {
    if (!singlePdf) return;
    const keepIndices = [];
    for (let i = 1; i <= singlePdf.pageCount; i++) {
      if (!removedPages.has(i)) keepIndices.push(i - 1);
    }
    if (!keepIndices.length) {
      setError('Tüm sayfalar silinmek üzere işaretlendi; en az 1 sayfa kalmalı.');
      return;
    }

    setError('');
    setStatusMsg('');
    setBusy(true);
    try {
      const src = await PDFDocument.load(singlePdf.bytes);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, keepIndices);
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      const base = singlePdf.name.replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}-duzenlenmis.pdf`);
      setStatusMsg(`${keepIndices.length} sayfalık yeni PDF indirildi.`);
    } catch {
      setError('Sayfalar işlenirken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleExtractRange = async () => {
    if (!singlePdf) return;
    const pages = parsePageRanges(rangeText, singlePdf.pageCount);
    if (!pages.length) {
      setError(`Geçerli sayfa aralığı girin (1 - ${singlePdf.pageCount}). Örnek: 1-3, 5`);
      return;
    }
    setError('');
    setStatusMsg('');
    setBusy(true);

    try {
      const src = await PDFDocument.load(singlePdf.bytes);
      const out = await PDFDocument.create();
      const copied = await out.copyPages(
        src,
        pages.map((p) => p - 1)
      );
      copied.forEach((p) => out.addPage(p));
      const outBytes = await out.save();
      const base = singlePdf.name.replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}-secili.pdf`);
      setStatusMsg(`${pages.length} sayfa ayıklandı ve indirildi.`);
    } catch {
      setError('Aralık ayıklanırken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleSplitByChunks = async () => {
    if (!singlePdf) return;
    const chunk = Math.max(1, Math.min(singlePdf.pageCount, Number(splitChunkSize) || 1));
    setError('');
    setStatusMsg('');
    setBusy(true);

    try {
      const src = await PDFDocument.load(singlePdf.bytes);
      const base = singlePdf.name.replace(/\.pdf$/i, '');
      const outputs = [];

      for (let start = 0; start < singlePdf.pageCount; start += chunk) {
        const end = Math.min(singlePdf.pageCount, start + chunk);
        const indices = [];
        for (let idx = start; idx < end; idx++) indices.push(idx);
        const part = await PDFDocument.create();
        const copied = await part.copyPages(src, indices);
        copied.forEach((p) => part.addPage(p));
        const bytes = await part.save();
        const label = start + 1 === end ? `Sayfa ${start + 1}` : `Sayfa ${start + 1}-${end}`;
        outputs.push({
          name: `${base}-s${start + 1}${start + 1 === end ? '' : `-${end}`}.pdf`,
          bytes,
          pageLabel: label,
        });
      }
      setSplitOutputs(outputs);
      setStatusMsg(`PDF ${outputs.length} parçaya bölündü; aşağıdan indirebilirsiniz.`);
    } catch {
      setError('PDF bölme sırasında hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddImgFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    setError('');
    setStatusMsg('');
    const loaded = [];
    for (const f of files) {
      const url = URL.createObjectURL(f);
      const bytes = new Uint8Array(await f.arrayBuffer());
      loaded.push({
        id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        size: f.size,
        type: f.type,
        url,
        bytes,
      });
    }
    setImgFiles((prev) => [...prev, ...loaded]);
  };

  const handleBuildImgPdf = async () => {
    if (!imgFiles.length) return;
    setError('');
    setStatusMsg('');
    setBusy(true);
    try {
      const doc = await PDFDocument.create();
      for (const item of imgFiles) {
        let embedded;
        if (item.type === 'image/jpeg' || item.type === 'image/jpg') {
          embedded = await doc.embedJpg(item.bytes);
        } else if (item.type === 'image/png') {
          embedded = await doc.embedPng(item.bytes);
        } else {
          // WebP / other image -> convert to PNG via canvas
          const imgEl = await new Promise((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = reject;
            i.src = item.url;
          });
          const c = document.createElement('canvas');
          c.width = imgEl.naturalWidth || imgEl.width;
          c.height = imgEl.naturalHeight || imgEl.height;
          c.getContext('2d').drawImage(imgEl, 0, 0);
          const pngBlob = await new Promise((res) => c.toBlob(res, 'image/png'));
          const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
          embedded = await doc.embedPng(pngBytes);
        }
        const page = doc.addPage([embedded.width, embedded.height]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: embedded.width,
          height: embedded.height,
        });
      }
      const outBytes = await doc.save();
      downloadBytes(outBytes, 'kora-gorseller.pdf');
      setStatusMsg(`${imgFiles.length} görsel tek PDF olarak birleştirildi ve indirildi.`);
    } catch {
      setError('Görseller PDF’e dönüştürülürken hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Privacy Banner + Mode Tabs */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] pb-5 sm:flex-row sm:items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs text-emerald-400">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>PDF-lib · Dosyalar cihazınızda işlenir, sunucuya yüklenmez</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'merge', label: 'Birleştir', icon: Layers },
            { id: 'pages', label: 'Sayfa Sil', icon: Trash2 },
            { id: 'split', label: 'Böl / Ayır', icon: Scissors },
            { id: 'edit', label: 'Düzenle & İmzala', icon: PenTool },
            { id: 'img2pdf', label: 'Görsel → PDF', icon: ImageIcon },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError('');
                  setStatusMsg('');
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <TabIcon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* MERGE MODE */}
      {mode === 'merge' && (
        <div className="space-y-4">
          <input
            ref={mergeInputRef}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              handleAddMergeFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            onClick={() => mergeInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleAddMergeFiles(e.dataTransfer.files);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-6 py-10 text-center transition-colors hover:border-[var(--ink-primary)]/45"
          >
            <Upload className="h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
              Birleştirmek istediğiniz PDF dosyalarını seçin veya sürükleyin
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Birden fazla PDF ekleyip sırasını yukarı/aşağı oklarla düzenleyebilirsiniz
            </p>
          </div>

          {mergeFiles.length > 0 && (
            <div className="space-y-2.5">
              {mergeFiles.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-mono-tech flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--ink-muted)]">
                      {idx + 1}
                    </span>
                    <FileText className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                        {item.name}
                      </p>
                      <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                        {item.pageCount} sayfa · {formatBytes(item.size)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveMergeFile(idx, -1)}
                      aria-label="Yukarı taşı"
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === mergeFiles.length - 1}
                      onClick={() => moveMergeFile(idx, 1)}
                      aria-label="Aşağı taşı"
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeMergeFile(item.id)}
                      aria-label="Kaldır"
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => mergeInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-primary)]/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>PDF Ekle</span>
                </button>

                <button
                  type="button"
                  disabled={busy || mergeFiles.length < 2}
                  onClick={handleMergeDownload}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                  <span>{busy ? 'Birleştiriliyor...' : "PDF'leri Birleştir ve İndir"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PAGES / SPLIT MODES */}
      {(mode === 'pages' || mode === 'split') && (
        <div className="space-y-5">
          <input
            ref={singleInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              handleLoadSinglePdf(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div
            onClick={() => singleInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleLoadSinglePdf(e.dataTransfer.files?.[0]);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-6 py-8 text-center transition-colors hover:border-[var(--ink-primary)]/45"
          >
            <FileText className="h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-2.5 text-sm font-medium text-[var(--ink-primary)]">
              {singlePdf ? singlePdf.name : 'Düzenlemek istediğiniz PDF dosyasını seçin'}
            </p>
            <p className="mt-1 font-mono-tech text-xs text-[var(--ink-muted)]">
              {singlePdf
                ? `${singlePdf.pageCount} sayfa · ${formatBytes(singlePdf.size)} (Değiştirmek için tıklayın)`
                : 'Sürükleyip bırakın veya tıklayın'}
            </p>
          </div>

          {singlePdf && mode === 'pages' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[var(--ink-muted)]">
                  Silmek istediğiniz sayfalara tıklayın ({removedPages.size} sayfa işaretli)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const odds = new Set();
                      for (let i = 1; i <= singlePdf.pageCount; i += 2) odds.add(i);
                      setRemovedPages(odds);
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    Tek Sayfaları İşaretle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const evens = new Set();
                      for (let i = 2; i <= singlePdf.pageCount; i += 2) evens.add(i);
                      setRemovedPages(evens);
                    }}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    Çift Sayfaları İşaretle
                  </button>
                  <button
                    type="button"
                    onClick={() => setRemovedPages(new Set())}
                    className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    Temizle
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {Array.from({ length: singlePdf.pageCount }, (_, i) => i + 1).map((pageNum) => {
                  const marked = removedPages.has(pageNum);
                  const thumb = thumbs[pageNum];
                  return (
                    <div
                      key={pageNum}
                      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-all ${
                        marked
                          ? 'border-rose-500/60 bg-rose-500/12'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 hover:border-[var(--ink-primary)]/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleRemovePage(pageNum)}
                        className="flex flex-1 cursor-pointer flex-col text-left"
                      >
                        <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-white/95">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={`Sayfa ${pageNum}`}
                              className={`h-full w-full object-contain transition-opacity ${
                                marked ? 'opacity-35 grayscale' : 'opacity-100'
                              }`}
                            />
                          ) : (
                            <span className="font-mono-tech text-xs text-neutral-400">
                              {pageNum <= 60 ? 'Yükleniyor...' : `Sayfa ${pageNum}`}
                            </span>
                          )}
                          {marked && (
                            <span className="absolute inset-0 flex items-center justify-center bg-rose-950/35 text-xs font-semibold text-rose-200">
                              SİLİNECEK
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-2 text-xs">
                          <span
                            className={`font-mono-tech font-semibold ${
                              marked ? 'text-rose-300 line-through' : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            Sayfa {pageNum}
                          </span>
                          <span
                            className={`text-[10px] ${
                              marked ? 'text-rose-300' : 'text-emerald-400'
                            }`}
                          >
                            {marked ? 'Sil' : 'Kalır'}
                          </span>
                        </div>
                      </button>

                      {thumb && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewPage({ pageNum, src: thumb });
                          }}
                          aria-label={`Sayfa ${pageNum} büyüt`}
                          className="absolute top-2 right-2 cursor-pointer rounded-lg bg-black/65 p-1.5 text-white opacity-85 backdrop-blur-sm transition-opacity hover:opacity-100"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDownloadWithoutRemoved}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {busy
                      ? 'Hazırlanıyor...'
                      : `Kalan ${singlePdf.pageCount - removedPages.size} Sayfayı İndir`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {singlePdf && mode === 'split' && (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Range Extract */}
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4">
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Belirli Sayfaları Ayır
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  İstediğiniz sayfa aralıklarını tek bir PDF olarak çıkarın (ör. <code>1-3, 5</code>).
                </p>
                <input
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  placeholder="Örn: 1-3, 5"
                  className="font-mono-tech w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleExtractRange}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-primary)] hover:opacity-90 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                  <span>Seçili Aralığı İndir</span>
                </button>
              </div>

              {/* Split by N pages */}
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-4">
                <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                  Parçalara Böl
                </h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Her <strong>N</strong> sayfada bir ayrı PDF dosyası üretin (1 = her sayfa ayrı PDF).
                </p>
                <input
                  type="number"
                  min={1}
                  max={singlePdf.pageCount}
                  value={splitChunkSize}
                  onChange={(e) => setSplitChunkSize(e.target.value)}
                  className="font-mono-tech w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSplitByChunks}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/45 disabled:opacity-40"
                >
                  <Scissors className="h-4 w-4" />
                  <span>Parçaları Oluştur</span>
                </button>
              </div>

              {splitOutputs.length > 0 && (
                <div className="space-y-2 md:col-span-2">
                  <p className="text-xs font-medium text-[var(--ink-primary)]">
                    Oluşturulan Parçalar ({splitOutputs.length})
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {splitOutputs.map((out) => (
                      <button
                        key={out.name}
                        type="button"
                        onClick={() => downloadBytes(out.bytes, out.name)}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-3.5 py-2.5 text-left text-xs hover:border-[var(--ink-primary)]/45"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--ink-primary)]">
                            {out.name}
                          </p>
                          <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                            {out.pageLabel} · {formatBytes(out.bytes.length)}
                          </p>
                        </div>
                        <Download className="h-4 w-4 shrink-0 text-[var(--ink-primary)]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {mode === 'edit' && (
        <PdfEditorPanel
          singlePdf={singlePdf}
          onLoadSinglePdf={handleLoadSinglePdf}
          onError={setError}
          onStatus={setStatusMsg}
        />
      )}

      {mode === 'img2pdf' && (
        <div className="space-y-4">
          <input
            ref={imgInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleAddImgFiles(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            onClick={() => imgInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleAddImgFiles(e.dataTransfer.files);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-6 py-10 text-center transition-colors hover:border-[var(--ink-primary)]/45"
          >
            <ImageIcon className="h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
              PDF&apos;e dönüştürmek istediğiniz görselleri seçin veya sürükleyin
            </p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              JPG, PNG veya WebP fotoğrafları sırayla tek PDF dosyasında birleştirir
            </p>
          </div>

          {imgFiles.length > 0 && (
            <div className="space-y-2.5">
              {imgFiles.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 px-4 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={item.url}
                      alt={item.name}
                      className="h-10 w-10 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--ink-primary)]">
                        {item.name}
                      </p>
                      <p className="font-mono-tech text-[11px] text-[var(--ink-muted)]">
                        Sayfa {idx + 1} · {formatBytes(item.size)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        setImgFiles((prev) => {
                          const next = [...prev];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          return next;
                        });
                      }}
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === imgFiles.length - 1}
                      onClick={() => {
                        setImgFiles((prev) => {
                          const next = [...prev];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          return next;
                        });
                      }}
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(item.url);
                        setImgFiles((prev) => prev.filter((f) => f.id !== item.id));
                      }}
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--ink-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Görsel Ekle
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleBuildImgPdf}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[var(--ink-primary)] px-5 py-2 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{busy ? 'Oluşturuluyor...' : "PDF'e Dönüştür ve İndir"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {previewPage && (
        <div
          onClick={() => setPreviewPage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#11141C] p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="font-mono-tech text-xs text-white/80">
                Sayfa {previewPage.pageNum} Önizleme
              </span>
              <button
                type="button"
                onClick={() => setPreviewPage(null)}
                aria-label="Önizlemeyi kapat"
                className="cursor-pointer rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewPage.src}
              alt={`Sayfa ${previewPage.pageNum}`}
              className="max-h-[76vh] w-full rounded-xl bg-white object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
