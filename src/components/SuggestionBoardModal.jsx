import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Lightbulb,
  Send,
  ShieldCheck,
  ThumbsUp,
  X,
} from 'lucide-react';

const VOTED_STORAGE_KEY = 'kora-voted-suggestions-v2';
const VOTER_ID_STORAGE_KEY = 'kora-voter-id-v1';

function getOrCreateVoterId() {
  try {
    let vid = localStorage.getItem(VOTER_ID_STORAGE_KEY);
    if (!vid || vid.length < 8) {
      vid =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(VOTER_ID_STORAGE_KEY, vid);
    }
    return vid;
  } catch {
    return '';
  }
}

const CATEGORIES = [
  'Günlük Araç',
  'Siber Güvenlik',
  'Geliştirici',
  'Tasarım',
  'Ağ & Performans',
  'Diğer',
];

const STATUS_BADGES = {
  incelemede: {
    label: 'İnceleniyor',
    cls: 'border-white/15 bg-white/8 text-[var(--ink-muted)]',
  },
  planlandi: {
    label: 'Planlandı',
    cls: 'border-sky-400/35 bg-sky-500/15 text-sky-300',
  },
  yapiliyor: {
    label: 'Yapılıyor',
    cls: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
  },
  yayinda: {
    label: 'Yayında',
    cls: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
  },
};

function loadVotedIds() {
  try {
    const raw = localStorage.getItem(VOTED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveVotedIds(ids) {
  try {
    localStorage.setItem(VOTED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

export default function SuggestionBoardModal({ open, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [votedIds, setVotedIds] = useState(loadVotedIds);
  const [votingId, setVotingId] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', text: string }
  const bodyRef = useRef(null);

  useEffect(() => {
    if (feedback && bodyRef.current) {
      bodyRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [feedback]);

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/suggestions');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        throw new Error('API bağlantısı bulunamadı');
      }
      const data = await res.json();
      if (data.ok && Array.isArray(data.items)) {
        setItems(data.items);
      }
    } catch {
      setFeedback({
        type: 'err',
        text: 'Öneri listesi yüklenemedi. Vercel ortamında canlı veritabanı ile çalışır.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setFeedback(null);
      fetchSuggestions();
    }
  }, [open, fetchSuggestions]);

  const handleVote = async (id) => {
    if (votedIds.includes(id) || votingId) return;
    setVotingId(id);
    setFeedback(null);

    // Optimistic instant update
    const prevItems = items;
    const prevVoted = votedIds;
    const nextVoted = [...new Set([...votedIds, id])];
    setVotedIds(nextVoted);
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, votes: (Number(item.votes) || 0) + 1 } : item
      )
    );

    try {
      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, voterId: getOrCreateVoterId() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setItems(prevItems);
        if (data.alreadyVoted) {
          saveVotedIds(nextVoted);
        } else {
          setVotedIds(prevVoted);
        }
        setFeedback({ type: 'err', text: data.error || 'Oy verilemedi.' });
        return;
      }

      saveVotedIds(nextVoted);
      setItems((prev) =>
        prev
          .map((item) => (item.id === id ? { ...item, votes: data.votes } : item))
          .sort((a, b) => (b.votes - a.votes) || (b.createdAt - a.createdAt))
      );
    } catch {
      setItems(prevItems);
      setVotedIds(prevVoted);
      setFeedback({ type: 'err', text: 'Bağlantı hatası nedeniyle oy kaydedilemedi.' });
    } finally {
      setVotingId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, category }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'Öneri gönderilemedi.' });
        return;
      }
      setTitle('');
      setDescription('');
      setFeedback({
        type: 'ok',
        text: data.message || 'Öneriniz alındı! Yönetici onayından sonra listede görünecektir.',
      });
    } catch {
      setFeedback({ type: 'err', text: 'Öneri gönderilirken bir hata oluştu.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Sonraki Aracı Sen Seç"
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/65 p-3 backdrop-blur-md sm:p-5"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/95 text-[var(--ink-primary)] shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-7 sm:py-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-2.5 py-0.5 text-[10px] font-medium text-[var(--ink-muted)]">
                  <Lightbulb className="h-3 w-3 text-sky-400" />
                  TOPLULUK YOL HARİTASI
                </div>
                <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                  Sonraki Aracı Sen Seç
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)] sm:text-sm">
                  Beğendiğin araç fikirlerine oy ver veya yeni bir araç öner. Öneriler onay sonrası yayınlanır.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div ref={bodyRef} className="grid flex-1 gap-5 overflow-y-auto p-5 sm:grid-cols-12 sm:p-7">
              {feedback && (
                <div
                  className={`flex items-start gap-2 rounded-2xl border p-3 text-xs leading-relaxed sm:col-span-12 ${
                    feedback.type === 'ok'
                      ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  {feedback.type === 'ok' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Left: Voting List */}
              <div className="space-y-3 sm:col-span-7">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                    OYLAMA LİSTESİ ({items.length})
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    Tek oy korumalı
                  </span>
                </div>

                {loading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="h-20 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50"
                      />
                    ))}
                  </div>
                ) : items.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 p-6 text-center text-xs text-[var(--ink-muted)]">
                    Henüz onaylanmış öneri yok. İlk öneriyi sağdaki formdan gönderebilirsin!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((item) => {
                      const hasVoted = votedIds.includes(item.id);
                      const badge = STATUS_BADGES[item.status] || STATUS_BADGES.incelemede;
                      return (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 p-4 transition-colors hover:border-[var(--ink-primary)]/25"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]">
                                {item.category}
                              </span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </div>
                            <h4 className="mt-2 text-sm font-semibold text-[var(--ink-primary)]">
                              {item.title}
                            </h4>
                            {item.description && (
                              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                                {item.description}
                              </p>
                            )}
                            {item.adminNote && (
                              <p className="mt-2 rounded-xl border border-sky-400/25 bg-sky-500/10 px-2.5 py-1.5 text-[11px] text-sky-300">
                                Yönetici Notu: {item.adminNote}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={hasVoted || votingId === item.id}
                            onClick={() => handleVote(item.id)}
                            className={`flex shrink-0 cursor-pointer flex-col items-center justify-center rounded-2xl border px-3 py-2 text-xs font-semibold transition-all disabled:cursor-default ${
                              hasVoted
                                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 text-[var(--ink-primary)] hover:border-[var(--ink-primary)]/50 hover:bg-[var(--ink-primary)] hover:text-[var(--bg-primary)]'
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" />
                            <span className="mt-1 tabular-nums">{item.votes}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Submit Form */}
              <div className="sm:col-span-5">
                <form
                  onSubmit={handleSubmit}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/55 p-4 sm:p-5"
                >
                  <div className="flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-amber-400" />
                    <h3 className="text-sm font-semibold">Yeni Araç Öner</h3>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-muted)]">
                    Spam koruması nedeniyle öneriler yönetici onayından sonra oylamaya açılır.
                  </p>

                  <div className="mt-4 space-y-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                        Araç Adı *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={80}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Örn: PDF Birleştirici, Regex Test..."
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)]/70 focus:border-[var(--ink-primary)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                        Kategori
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-[var(--ink-muted)]">
                        Kısa Açıklama (İsteğe bağlı)
                      </label>
                      <textarea
                        rows={3}
                        maxLength={260}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Bu araç ne işe yaramalı?"
                        className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)]/70 focus:border-[var(--ink-primary)] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || title.trim().length < 3}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? 'Gönderiliyor...' : 'Öneriyi Gönder'}
                    </button>
                  </div>

                  {feedback && (
                    <div
                      className={`mt-3 flex items-start gap-2 rounded-xl border p-2.5 text-[11px] leading-relaxed ${
                        feedback.type === 'ok'
                          ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {feedback.type === 'ok' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{feedback.text}</span>
                    </div>
                  )}
                </form>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
