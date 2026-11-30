import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';

const ADMIN_PASS_SESSION_KEY = 'kora-admin-pass-session';

const STATUS_OPTIONS = [
  { value: 'incelemede', label: 'İnceleniyor' },
  { value: 'planlandi', label: 'Planlandı' },
  { value: 'yapiliyor', label: 'Yapılıyor' },
  { value: 'yayinda', label: 'Yayında' },
];

export default function AdminSuggestionsModal({ open, onClose }) {
  const [password, setPassword] = useState(
    () => sessionStorage.getItem(ADMIN_PASS_SESSION_KEY) || ''
  );
  const [unlocked, setUnlocked] = useState(false);
  const [items, setItems] = useState([]);
  const [storageMode, setStorageMode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('pending'); // 'pending' | 'approved' | 'all'
  const [busyId, setBusyId] = useState(null);

  const loadAdminItems = useCallback(async (pwd) => {
    if (!pwd) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin-suggestions', {
        headers: { 'x-admin-password': pwd },
      });
      const data = await res.json();
      if (!res.ok) {
        setUnlocked(false);
        setError(data.error || 'Yetkisiz erişim.');
        return;
      }
      sessionStorage.setItem(ADMIN_PASS_SESSION_KEY, pwd);
      setUnlocked(true);
      setItems(Array.isArray(data.items) ? data.items : []);
      setStorageMode(data.storageMode || '');
    } catch {
      setError('Yönetici API bağlantısı kurulamadı.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      const saved = sessionStorage.getItem(ADMIN_PASS_SESSION_KEY);
      if (saved) {
        setPassword(saved);
        loadAdminItems(saved);
      }
    }
  }, [open, loadAdminItems]);

  const handleLogin = (e) => {
    e.preventDefault();
    loadAdminItems(password);
  };

  const handleAction = async (id, action, status) => {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch('/api/admin-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-password': password,
        },
        body: JSON.stringify({ id, action, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'İşlem başarısız.');
        return;
      }
      if (Array.isArray(data.items)) {
        setItems(data.items);
      }
    } catch {
      setError('Sunucu ile iletişim kurulamadı.');
    } finally {
      setBusyId(null);
    }
  };

  const pendingCount = items.filter((i) => !i.approved).length;
  const approvedCount = items.filter((i) => i.approved).length;
  const visibleItems = items.filter((i) => {
    if (filter === 'pending') return !i.approved;
    if (filter === 'approved') return i.approved;
    return true;
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-5"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/95 text-[var(--ink-primary)] shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                  <Lock className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-semibold">Mini Admin Paneli</h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Öneri onaylama, durum güncelleme ve spam temizleme
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              {!unlocked ? (
                <form onSubmit={handleLogin} className="mx-auto max-w-sm space-y-4 py-6">
                  <div className="text-center">
                    <ShieldAlert className="mx-auto h-8 w-8 text-amber-400" />
                    <h3 className="mt-2 text-sm font-semibold">Yönetici Doğrulaması</h3>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      Vercel ortam değişkenlerindeki <code className="rounded bg-white/10 px-1 py-0.5">ADMIN_PASSWORD</code> şifresini girin.
                    </p>
                  </div>

                  <input
                    type="password"
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Yönetici şifresi..."
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3.5 py-2.5 text-sm text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
                  />

                  {error && (
                    <p className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full cursor-pointer rounded-xl bg-[var(--ink-primary)] py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {loading ? 'Doğrulanıyor...' : 'Paneli Aç'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { key: 'pending', label: `Onay Bekleyen (${pendingCount})` },
                        { key: 'approved', label: `Yayında (${approvedCount})` },
                        { key: 'all', label: `Tümü (${items.length})` },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setFilter(tab.key)}
                          className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                            filter === tab.key
                              ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {storageMode && (
                        <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                          DB: {storageMode === 'redis' ? 'Upstash Redis' : 'Bellek'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => loadAdminItems(password)}
                        title="Yenile"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {error && (
                    <p className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                      {error}
                    </p>
                  )}

                  {visibleItems.length === 0 ? (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 p-6 text-center text-xs text-[var(--ink-muted)]">
                      Bu sekmede gösterilecek öneri yok.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/55 p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] text-[var(--ink-muted)]">
                                  {item.category}
                                </span>
                                <span className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                                  {item.votes} oy
                                </span>
                                {!item.approved && (
                                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                                    Onay Bekliyor
                                  </span>
                                )}
                              </div>
                              <h4 className="mt-1.5 text-sm font-semibold">{item.title}</h4>
                              {item.description && (
                                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                                  {item.description}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {!item.approved ? (
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handleAction(item.id, 'approve', 'incelemede')}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Onayla
                                </button>
                              ) : (
                                <>
                                  <select
                                    disabled={busyId === item.id}
                                    value={item.status || 'incelemede'}
                                    onChange={(e) => handleAction(item.id, 'status', e.target.value)}
                                    className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/80 px-2.5 py-1.5 text-[11px] text-[var(--ink-primary)] focus:outline-none"
                                  >
                                    {STATUS_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={busyId === item.id}
                                    onClick={() => handleAction(item.id, 'unapprove')}
                                    title="Yayından Kaldır"
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                                  >
                                    <EyeOff className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => handleAction(item.id, 'delete')}
                                title="Sil"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
