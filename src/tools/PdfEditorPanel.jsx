import { useEffect, useRef, useState } from 'react';
import { PDFDocument, degrees, rgb } from 'pdf-lib';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  EyeOff,
  PenTool,
  RotateCcw,
  RotateCw,
  Stamp,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';

function downloadBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTextToPngBytes(text, { color = '#111827', fontSize = 18, bold = false, fontFamily = 'Geist, system-ui, sans-serif' }) {
  const scale = 3;
  const lines = String(text || '').split('\n');
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  const fontSpec = `${bold ? '700' : '500'} ${fontSize * scale}px ${fontFamily}`;
  mctx.font = fontSpec;

  const lineHeight = fontSize * scale * 1.25;
  const maxW = Math.max(
    40 * scale,
    ...lines.map((line) => mctx.measureText(line || ' ').width)
  );
  const padX = 8 * scale;
  const padY = 6 * scale;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(maxW + padX * 2);
  canvas.height = Math.ceil(lines.length * lineHeight + padY * 2);
  const ctx = canvas.getContext('2d');
  ctx.font = fontSpec;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';

  lines.forEach((line, idx) => {
    ctx.fillText(line, padX, padY + idx * lineHeight);
  });

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
    aspect: canvas.width / Math.max(1, canvas.height),
    widthPx: canvas.width / scale,
    heightPx: canvas.height / scale,
  };
}

function renderWatermarkPng(text, color = '#64748b') {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(450, 250);
  ctx.rotate((-28 * Math.PI) / 180);
  ctx.font = '700 84px Geist, system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
  return canvas.toDataURL('image/png');
}

function hexToRgbNorm(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  if (Number.isNaN(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function dataUrlToUint8(dataUrl) {
  const base64 = String(dataUrl || '').split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export default function PdfEditorPanel({ singlePdf, onLoadSinglePdf, onError, onStatus }) {
  const fileInputRef = useRef(null);
  const stageRef = useRef(null);
  const sigCanvasRef = useRef(null);
  const drawingRef = useRef(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pagePreview, setPagePreview] = useState(null); // { dataUrl, width, height }
  const [renderingPage, setRenderingPage] = useState(false);
  const [rotations, setRotations] = useState({}); // { [pageNum]: 0|90|180|270 }

  const [activeTool, setActiveTool] = useState('sign'); // 'sign' | 'text' | 'whiteout' | 'redact'
  const [annotations, setAnnotations] = useState([]); // [{ id, page, type, xPct, yPct, wPct, hPct, dataUrl?, bgColor?, text? }]
  const [selectedId, setSelectedId] = useState(null);
  const [busyExport, setBusyExport] = useState(false);

  // Signature creator
  const [sigMode, setSigMode] = useState('draw'); // 'draw' | 'type'
  const [sigColor, setSigColor] = useState('#0f172a');
  const [sigTyped, setSigTyped] = useState('');
  const [sigHasStroke, setSigHasStroke] = useState(false);

  // Text / Whiteout creator
  const [textInput, setTextInput] = useState('');
  const [textColor, setTextColor] = useState('#111827');
  const [textSize, setTextSize] = useState(18);
  const [textBold, setTextBold] = useState(false);
  const [whiteoutBg, setWhiteoutBg] = useState('#ffffff');

  // Watermark
  const [watermarkText, setWatermarkText] = useState('');

  // Reset editor state when a new PDF is loaded
  useEffect(() => {
    setCurrentPage(1);
    setRotations({});
    setAnnotations([]);
    setSelectedId(null);
  }, [singlePdf?.bytes]);

  // Render active page preview via pdfjs-dist
  useEffect(() => {
    if (!singlePdf?.bytes) {
      setPagePreview(null);
      return;
    }
    let cancelled = false;
    setRenderingPage(true);

    (async () => {
      try {
        const [pdfjsLib, workerMod] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ]);
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
        const pdf = await pdfjsLib.getDocument({ data: singlePdf.bytes.slice() }).promise;
        const safePage = Math.max(1, Math.min(pdf.numPages, currentPage));
        const page = await pdf.getPage(safePage);
        const extraRot = rotations[safePage] || 0;
        const baseRot = page.rotate || 0;
        const viewport = page.getViewport({ scale: 1.5, rotation: (baseRot + extraRot) % 360 });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) {
          setPagePreview({
            dataUrl: canvas.toDataURL('image/jpeg', 0.88),
            width: canvas.width,
            height: canvas.height,
          });
        }
      } catch {
        if (!cancelled) onError?.('Sayfa önizlemesi oluşturulamadı.');
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [singlePdf?.bytes, currentPage, rotations, onError]);

  // Signature canvas drawing handlers
  const getCanvasPoint = (e) => {
    const canvas = sigCanvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startDraw = (e) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    drawingRef.current = true;
    setSigHasStroke(true);
    const ctx = canvas.getContext('2d');
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = sigColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const moveDraw = (e) => {
    if (!drawingRef.current) return;
    if (e.cancelable) e.preventDefault();
    const canvas = sigCanvasRef.current;
    const ctx = canvas.getContext('2d');
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => {
    drawingRef.current = false;
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSigHasStroke(false);
  };

  const addSignatureToPage = () => {
    if (!pagePreview) return;
    let dataUrl = '';
    let aspect = 2.4;

    if (sigMode === 'draw') {
      if (!sigHasStroke || !sigCanvasRef.current) {
        onError?.('Önce kutuya imzanızı çizin.');
        return;
      }
      dataUrl = sigCanvasRef.current.toDataURL('image/png');
      aspect = sigCanvasRef.current.width / sigCanvasRef.current.height;
    } else {
      if (!sigTyped.trim()) {
        onError?.('Lütfen imza için adınızı yazın.');
        return;
      }
      const rendered = renderTextToPngBytes(sigTyped.trim(), {
        color: sigColor,
        fontSize: 34,
        bold: false,
        fontFamily: '"Caveat", cursive, serif',
      });
      dataUrl = rendered.dataUrl;
      aspect = rendered.aspect;
    }

    onError?.('');
    const wPct = 0.26;
    const stageAspect = pagePreview.width / Math.max(1, pagePreview.height);
    const hPct = Math.min(0.28, (wPct * stageAspect) / Math.max(0.2, aspect));
    const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setAnnotations((prev) => [
      ...prev,
      {
        id,
        page: currentPage,
        type: 'image',
        xPct: 0.37,
        yPct: 0.7,
        wPct,
        hPct,
        aspect,
        dataUrl,
      },
    ]);
    setSelectedId(id);
    onStatus?.('İmza sayfaya eklendi. Sürükleyip konumlandırabilirsiniz.');
  };

  const addTextToPage = (withWhiteout = false) => {
    if (!pagePreview) return;
    const clean = textInput.trim();
    if (!clean && !withWhiteout) {
      onError?.('Eklemek için metin yazın.');
      return;
    }
    onError?.('');

    let dataUrl = null;
    let wPct = 0.24;
    let hPct = 0.055;

    if (clean) {
      const rendered = renderTextToPngBytes(clean, {
        color: textColor,
        fontSize: textSize,
        bold: textBold,
      });
      dataUrl = rendered.dataUrl;
      const stageW = pagePreview.width / 1.5;
      const stageH = pagePreview.height / 1.5;
      wPct = Math.max(0.08, Math.min(0.75, rendered.widthPx / Math.max(1, stageW)));
      hPct = Math.max(0.03, Math.min(0.4, rendered.heightPx / Math.max(1, stageH)));
    }

    const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setAnnotations((prev) => [
      ...prev,
      {
        id,
        page: currentPage,
        type: withWhiteout ? 'whiteout' : 'image',
        xPct: 0.25,
        yPct: 0.35,
        wPct,
        hPct,
        dataUrl,
        bgColor: withWhiteout ? whiteoutBg : null,
      },
    ]);
    setSelectedId(id);
    onStatus?.(
      withWhiteout
        ? 'Kapatma & metin kutusu eklendi. Eski yazının üstüne sürükleyin.'
        : 'Metin sayfaya eklendi. Sürükleyip konumlandırabilirsiniz.'
    );
  };

  const addRedactionToPage = () => {
    if (!pagePreview) return;
    onError?.('');
    const id = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setAnnotations((prev) => [
      ...prev,
      {
        id,
        page: currentPage,
        type: 'redact',
        xPct: 0.3,
        yPct: 0.4,
        wPct: 0.25,
        hPct: 0.045,
        bgColor: '#000000',
      },
    ]);
    setSelectedId(id);
    onStatus?.('Sansür kutusu eklendi. Gizlenecek alanın üstüne sürükleyin.');
  };

  // Dragging annotations on page preview
  const startDragAnnotation = (e, ann) => {
    e.stopPropagation();
    setSelectedId(ann.id);
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const startX = e.touches ? e.touches[0].clientX : e.clientX;
    const startY = e.touches ? e.touches[0].clientY : e.clientY;
    const origX = ann.xPct;
    const origY = ann.yPct;

    const onMove = (ev) => {
      if (ev.cancelable) ev.preventDefault();
      const cx = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const cy = ev.touches ? ev.touches[0].clientY : ev.clientY;
      const dxPct = (cx - startX) / Math.max(1, rect.width);
      const dyPct = (cy - startY) / Math.max(1, rect.height);
      const nextX = Math.max(0, Math.min(1 - ann.wPct, origX + dxPct));
      const nextY = Math.max(0, Math.min(1 - ann.hPct, origY + dyPct));
      setAnnotations((prev) =>
        prev.map((item) => (item.id === ann.id ? { ...item, xPct: nextX, yPct: nextY } : item))
      );
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
  };

  const startResizeAnnotation = (e, ann, axis = 'xy') => {
    e.stopPropagation();
    setSelectedId(ann.id);
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const startX = e.touches ? e.touches[0].clientX : e.clientX;
    const startY = e.touches ? e.touches[0].clientY : e.clientY;
    const origW = ann.wPct;
    const origH = ann.hPct;

    const onMove = (ev) => {
      if (ev.cancelable) ev.preventDefault();
      const cx = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const cy = ev.touches ? ev.touches[0].clientY : ev.clientY;
      const dxPct = (cx - startX) / Math.max(1, rect.width);
      const dyPct = (cy - startY) / Math.max(1, rect.height);

      const nextW =
        axis === 'y' ? origW : Math.max(0.03, Math.min(1 - ann.xPct, origW + dxPct));
      const nextH =
        axis === 'x' ? origH : Math.max(0.015, Math.min(1 - ann.yPct, origH + dyPct));

      setAnnotations((prev) =>
        prev.map((item) => (item.id === ann.id ? { ...item, wPct: nextW, hPct: nextH } : item))
      );
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
  };

  const setSelectedDimension = (field, nextVal) => {
    if (!selectedAnn) return;
    setAnnotations((prev) =>
      prev.map((a) => {
        if (a.id !== selectedAnn.id) return a;
        if (field === 'wPct') {
          const w = Math.max(0.03, Math.min(0.96, nextVal));
          return { ...a, wPct: w, xPct: Math.min(a.xPct, 1 - w) };
        }
        const h = Math.max(0.015, Math.min(0.75, nextVal));
        return { ...a, hPct: h, yPct: Math.min(a.yPct, 1 - h) };
      })
    );
  };

  const rotateCurrentPage = (delta) => {
    setRotations((prev) => {
      const cur = prev[currentPage] || 0;
      return { ...prev, [currentPage]: (cur + delta + 360) % 360 };
    });
  };

  const selectedAnn = annotations.find((a) => a.id === selectedId) || null;

  const updateSelectedSize = (scaleFactor) => {
    if (!selectedAnn) return;
    setAnnotations((prev) =>
      prev.map((a) => {
        if (a.id !== selectedAnn.id) return a;
        const nextW = Math.max(0.05, Math.min(0.9, a.wPct * scaleFactor));
        const nextH = Math.max(0.025, Math.min(0.6, a.hPct * scaleFactor));
        return {
          ...a,
          wPct: nextW,
          hPct: nextH,
          xPct: Math.min(a.xPct, 1 - nextW),
          yPct: Math.min(a.yPct, 1 - nextH),
        };
      })
    );
  };

  const handleExportPdf = async () => {
    if (!singlePdf) return;
    setBusyExport(true);
    onError?.('');
    onStatus?.('');

    try {
      const doc = await PDFDocument.load(singlePdf.bytes);
      const pages = doc.getPages();
      const pngCache = new Map();

      const getEmbeddedPng = async (dataUrl) => {
        if (pngCache.has(dataUrl)) return pngCache.get(dataUrl);
        const bytes = dataUrlToUint8(dataUrl);
        const img = await doc.embedPng(bytes);
        pngCache.set(dataUrl, img);
        return img;
      };

      const wmClean = watermarkText.trim();
      const wmImg = wmClean ? await getEmbeddedPng(renderWatermarkPng(wmClean)) : null;

      for (let i = 0; i < pages.length; i++) {
        const pageNum = i + 1;
        const page = pages[i];
        const extraRot = rotations[pageNum] || 0;
        if (extraRot !== 0) {
          const curAngle = page.getRotation().angle || 0;
          page.setRotation(degrees((curAngle + extraRot) % 360));
        }

        const { width: pdfW, height: pdfH } = page.getSize();
        const pageAnns = annotations.filter((a) => a.page === pageNum);

        for (const ann of pageAnns) {
          const boxW = ann.wPct * pdfW;
          const boxH = ann.hPct * pdfH;
          const boxX = ann.xPct * pdfW;
          const boxY = pdfH - ann.yPct * pdfH - boxH;

          if (ann.type === 'redact' || ann.type === 'whiteout') {
            const [r, g, b] = hexToRgbNorm(ann.bgColor || '#ffffff');
            page.drawRectangle({
              x: boxX,
              y: boxY,
              width: boxW,
              height: boxH,
              color: rgb(r, g, b),
            });
          }

          if (ann.dataUrl) {
            const img = await getEmbeddedPng(ann.dataUrl);
            page.drawImage(img, {
              x: boxX,
              y: boxY,
              width: boxW,
              height: boxH,
            });
          }
        }

        if (wmImg) {
          const wmW = pdfW * 0.72;
          const wmH = (wmW * 500) / 900;
          page.drawImage(wmImg, {
            x: (pdfW - wmW) / 2,
            y: (pdfH - wmH) / 2,
            width: wmW,
            height: wmH,
          });
        }
      }

      const outBytes = await doc.save();
      const base = singlePdf.name.replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}-duzenlenmis.pdf`);
      onStatus?.('Düzenlenmiş PDF başarıyla oluşturuldu ve indirildi.');
    } catch {
      onError?.('PDF dışa aktarılırken hata oluştu.');
    } finally {
      setBusyExport(false);
    }
  };

  if (!singlePdf) {
    return (
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onLoadSinglePdf(f);
            e.target.value = '';
          }}
        />
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) onLoadSinglePdf(f);
          }}
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 px-6 py-10 text-center transition-colors hover:border-[var(--ink-primary)]/45"
        >
          <Upload className="h-7 w-7 text-[var(--ink-muted)]" />
          <p className="mt-3 text-sm font-medium text-[var(--ink-primary)]">
            İmzalamak veya düzenlemek istediğiniz PDF&apos;i seçin
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            İmza atma, yazı ekleme, mevcut yazıyı kapatıp düzeltme, sansürleme, döndürme ve filigran
          </p>
        </div>
      </div>
    );
  }

  const pageAnnotations = annotations.filter((a) => a.page === currentPage);

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Page Navigation + Rotate + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-mono-tech px-2 text-xs text-[var(--ink-primary)]">
            Sayfa {currentPage} / {singlePdf.pageCount}
          </span>
          <button
            type="button"
            disabled={currentPage >= singlePdf.pageCount}
            onClick={() => setCurrentPage((p) => Math.min(singlePdf.pageCount, p + 1))}
            className="cursor-pointer rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onLoadSinglePdf(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Başka PDF</span>
          </button>
          <button
            type="button"
            onClick={() => rotateCurrentPage(-90)}
            title="Sayfayı 90° sola döndür"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Sola Döndür</span>
          </button>
          <button
            type="button"
            onClick={() => rotateCurrentPage(90)}
            title="Sayfayı 90° sağa döndür"
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Sağa Döndür</span>
          </button>
          <button
            type="button"
            disabled={busyExport}
            onClick={handleExportPdf}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--ink-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{busyExport ? 'Hazırlanıyor...' : 'Düzenlenmiş PDF İndir'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Left Tool Controls, Right Interactive Page Preview */}
      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* Controls Column */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1.5">
            {[
              { id: 'sign', label: 'İmza At', icon: PenTool },
              { id: 'text', label: 'Metin Ekle', icon: Type },
              { id: 'whiteout', label: 'Kapat & Yaz', icon: Eraser },
              { id: 'redact', label: 'Sansürle', icon: EyeOff },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTool(t.id)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {activeTool === 'sign' && (
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
              <div className="flex items-center justify-between">
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSigMode('draw')}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium ${
                      sigMode === 'draw'
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                        : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    Çiz
                  </button>
                  <button
                    type="button"
                    onClick={() => setSigMode('type')}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium ${
                      sigMode === 'type'
                        ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                        : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                    }`}
                  >
                    El Yazısı
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {['#0f172a', '#1d4ed8', '#dc2626'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSigColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-5 w-5 cursor-pointer rounded-full border-2 ${
                        sigColor === c ? 'border-white ring-1 ring-white/60' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {sigMode === 'draw' ? (
                <div className="space-y-2">
                  <canvas
                    ref={sigCanvasRef}
                    width={420}
                    height={160}
                    onMouseDown={startDraw}
                    onMouseMove={moveDraw}
                    onMouseUp={endDraw}
                    onMouseLeave={endDraw}
                    onTouchStart={startDraw}
                    onTouchMove={moveDraw}
                    onTouchEnd={endDraw}
                    className="h-32 w-full cursor-crosshair touch-none rounded-xl border border-[var(--border-subtle)] bg-white"
                  />
                  <div className="flex justify-between gap-2">
                    <button
                      type="button"
                      onClick={clearSigCanvas}
                      className="cursor-pointer rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      Temizle
                    </button>
                    <button
                      type="button"
                      onClick={addSignatureToPage}
                      className="flex-1 cursor-pointer rounded-xl bg-[var(--ink-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--bg-primary)]"
                    >
                      İmzayı Sayfaya Ekle
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={sigTyped}
                    onChange={(e) => setSigTyped(e.target.value)}
                    placeholder="Adınız Soyadınız"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:outline-none"
                  />
                  {sigTyped && (
                    <div
                      className="rounded-xl border border-[var(--border-subtle)] bg-white px-3 py-2 text-center text-2xl"
                      style={{ fontFamily: '"Caveat", cursive', color: sigColor }}
                    >
                      {sigTyped}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={addSignatureToPage}
                    className="w-full cursor-pointer rounded-xl bg-[var(--ink-primary)] px-3 py-2 text-xs font-semibold text-[var(--bg-primary)]"
                  >
                    İmzayı Sayfaya Ekle
                  </button>
                </div>
              )}
            </div>
          )}

          {(activeTool === 'text' || activeTool === 'whiteout') && (
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
              <p className="text-[11px] text-[var(--ink-muted)]">
                {activeTool === 'whiteout'
                  ? 'Mevcut yazının üstünü arka planla kapatıp yeni metin yazın (boş bırakırsanız sadece silgi kutusu ekler).'
                  : 'Form alanlarına veya belgenin istediğiniz yerine metin ekleyin.'}
              </p>
              <textarea
                rows={2}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Yazılacak metin (Türkçe karakter destekli)..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-[var(--ink-muted)]">
                  <span>Boyut:</span>
                  <input
                    type="number"
                    min={10}
                    max={48}
                    value={textSize}
                    onChange={(e) => setTextSize(Math.max(10, Math.min(48, Number(e.target.value) || 16)))}
                    className="w-14 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2 py-1 text-xs text-[var(--ink-primary)]"
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--ink-muted)]">
                  <input
                    type="checkbox"
                    checked={textBold}
                    onChange={(e) => setTextBold(e.target.checked)}
                    className="accent-sky-500"
                  />
                  Kalın
                </label>
                <div className="flex items-center gap-1">
                  {['#111827', '#1d4ed8', '#dc2626', '#047857'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTextColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-4 w-4 cursor-pointer rounded-full border ${
                        textColor === c ? 'border-white ring-1 ring-white/60' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {activeTool === 'whiteout' && (
                <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                  <span>Kapatma Rengi:</span>
                  <div className="flex items-center gap-1.5">
                    {['#ffffff', '#f8fafc', '#fef9c3'].map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => setWhiteoutBg(bg)}
                        style={{ backgroundColor: bg }}
                        className={`h-5 w-5 cursor-pointer rounded-md border ${
                          whiteoutBg === bg ? 'border-sky-400 ring-1 ring-sky-400' : 'border-slate-400/50'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => addTextToPage(activeTool === 'whiteout')}
                className="w-full cursor-pointer rounded-xl bg-[var(--ink-primary)] px-3 py-2 text-xs font-semibold text-[var(--bg-primary)]"
              >
                {activeTool === 'whiteout' ? 'Kapatma & Yazı Kutusu Ekle' : 'Metni Sayfaya Ekle'}
              </button>
            </div>
          )}

          {activeTool === 'redact' && (
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
              <p className="text-xs text-[var(--ink-muted)]">
                TC Kimlik, IBAN veya gizli bilgileri kalıcı siyah sansür kutusuyla kapatın.
              </p>
              <button
                type="button"
                onClick={addRedactionToPage}
                className="w-full cursor-pointer rounded-xl bg-[var(--ink-primary)] px-3 py-2 text-xs font-semibold text-[var(--bg-primary)]"
              >
                Siyah Sansür Kutusu Ekle
              </button>
            </div>
          )}

          {/* Selected Item Size & Delete Controls */}
          {selectedAnn && selectedAnn.page === currentPage && (
            <div className="space-y-2 rounded-2xl border border-sky-400/35 bg-sky-500/10 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sky-200">Seçili Öğe</span>
                <button
                  type="button"
                  onClick={() => {
                    setAnnotations((prev) => prev.filter((a) => a.id !== selectedAnn.id));
                    setSelectedId(null);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/30"
                >
                  <Trash2 className="h-3 w-3" />
                  Sil
                </button>
              </div>
              <div className="space-y-2 pt-1">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-sky-100/90">
                    <span>Genişlik (Enine)</span>
                    <span className="font-mono-tech">{Math.round(selectedAnn.wPct * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={95}
                    step={0.5}
                    value={Number((selectedAnn.wPct * 100).toFixed(1))}
                    onChange={(e) => setSelectedDimension('wPct', Number(e.target.value) / 100)}
                    className="w-full accent-sky-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-sky-100/90">
                    <span>Yükseklik (Dikine)</span>
                    <span className="font-mono-tech">{Math.round(selectedAnn.hPct * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={1.5}
                    max={70}
                    step={0.5}
                    value={Number((selectedAnn.hPct * 100).toFixed(1))}
                    onChange={(e) => setSelectedDimension('hPct', Number(e.target.value) / 100)}
                    className="w-full accent-sky-400"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateSelectedSize(0.88)}
                  className="flex-1 cursor-pointer rounded-lg border border-white/15 py-1 text-center hover:bg-white/10"
                >
                  Oranlı Küçült -
                </button>
                <button
                  type="button"
                  onClick={() => updateSelectedSize(1.14)}
                  className="flex-1 cursor-pointer rounded-lg border border-white/15 py-1 text-center hover:bg-white/10"
                >
                  Oranlı Büyüt +
                </button>
              </div>
            </div>
          )}

          {/* Watermark */}
          <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
              <Stamp className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <span>Tüm Sayfalara Filigran (Opsiyonel)</span>
            </div>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              placeholder="Örn: ONAYLANDI, GİZLİ, KOPYA"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs text-[var(--ink-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Interactive PDF Page Stage */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/35 p-3 sm:p-5">
          {renderingPage || !pagePreview ? (
            <div className="py-24 text-xs text-[var(--ink-muted)]">Sayfa yükleniyor...</div>
          ) : (
            <div
              ref={stageRef}
              onClick={() => setSelectedId(null)}
              className="relative w-full max-w-[640px] overflow-hidden rounded-lg border border-white/15 bg-white shadow-2xl select-none"
              style={{ aspectRatio: `${pagePreview.width} / ${pagePreview.height}` }}
            >
              <img
                src={pagePreview.dataUrl}
                alt={`Sayfa ${currentPage}`}
                draggable={false}
                className="h-full w-full object-contain"
              />

              {watermarkText.trim() && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                  <span className="-rotate-25 text-4xl font-bold tracking-widest text-slate-500/25 uppercase sm:text-5xl">
                    {watermarkText}
                  </span>
                </div>
              )}

              {pageAnnotations.map((ann) => {
                const isSel = ann.id === selectedId;
                return (
                  <div
                    key={ann.id}
                    onMouseDown={(e) => startDragAnnotation(e, ann)}
                    onTouchStart={(e) => startDragAnnotation(e, ann)}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      left: `${ann.xPct * 100}%`,
                      top: `${ann.yPct * 100}%`,
                      width: `${ann.wPct * 100}%`,
                      height: `${ann.hPct * 100}%`,
                      backgroundColor: ann.bgColor || 'transparent',
                    }}
                    className={`absolute cursor-move touch-none ${
                      isSel
                        ? 'ring-2 ring-sky-500 ring-offset-1'
                        : 'hover:ring-1 hover:ring-sky-400/70'
                    }`}
                  >
                    {ann.dataUrl && (
                      <img
                        src={ann.dataUrl}
                        alt=""
                        draggable={false}
                        className="h-full w-full object-fill"
                      />
                    )}
                    {isSel && (
                      <>
                        {/* Right edge handle (horizontal / enine) */}
                        <div
                          title="Enini ayarla"
                          onMouseDown={(e) => startResizeAnnotation(e, ann, 'x')}
                          onTouchStart={(e) => startResizeAnnotation(e, ann, 'x')}
                          className="absolute top-1/2 -right-2 h-5 w-2.5 -translate-y-1/2 cursor-ew-resize rounded-full border border-white bg-sky-500 shadow"
                        />
                        {/* Bottom edge handle (vertical / dikine) */}
                        <div
                          title="Boyunu ayarla"
                          onMouseDown={(e) => startResizeAnnotation(e, ann, 'y')}
                          onTouchStart={(e) => startResizeAnnotation(e, ann, 'y')}
                          className="absolute -bottom-2 left-1/2 h-2.5 w-5 -translate-x-1/2 cursor-ns-resize rounded-full border border-white bg-sky-500 shadow"
                        />
                        {/* Bottom-right corner handle (both) */}
                        <div
                          title="En ve boyu ayarla"
                          onMouseDown={(e) => startResizeAnnotation(e, ann, 'xy')}
                          onTouchStart={(e) => startResizeAnnotation(e, ann, 'xy')}
                          className="absolute -right-2 -bottom-2 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-white bg-sky-500 shadow"
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <p className="mt-2.5 text-[11px] text-[var(--ink-muted)]">
            İpucu: Eklediğiniz imza, metin veya sansür kutusunu sürükleyip boyutlandırabilirsiniz.
          </p>
        </div>
      </div>
    </div>
  );
}
