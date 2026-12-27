import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bug, CheckCircle2, MessageSquarePlus, Send, X } from 'lucide-react';

export default function ToolFeedbackModal({ open, onClose, tool }) {
  const [type, setType] = useState('bug'); // 'bug' | 'feature' | 'contact'
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null); // { ok: boolean, text: string }

  useEffect(() => {
    if (open) {
      setStatus(null);
      setMessage('');
    }
  }, [open, tool?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          toolId: tool?.id || 'genel',
          toolName: tool?.name || 'Genel Site',
          message,
          contact,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ ok: false, text: data.error || 'Bildirim gönderilemedi.' });
        return;
      }
      setMessage('');
      setContact('');
      setStatus({
        ok: true,
        text: data.message || 'Bildiriminiz yöneticiye iletildi!',
      });
    } catch {
      setStatus({ ok: false, text: 'Bağlantı hatası nedeniyle gönderilemedi.' });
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
          aria-label="Hata Bildir / Fikir Ver"
          onClick={onClose}
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/95 p-5 text-[var(--ink-primary)] shadow-2xl backdrop-blur-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                  {tool?.name || 'Kora Araçlar'}
                </span>
                <h2 className="mt-1 text-lg font-semibold">
                  Hata Bildir / Fikir Ekle
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                  Bu araçta karşılaştığın bir sorunu veya eklemek istediğin bir özelliği doğrudan ilet.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Kapat"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'bug', label: 'Hata Var', icon: Bug },
                  { id: 'feature', label: 'Fikir / Ekle', icon: MessageSquarePlus },
                  { id: 'contact', label: 'İletişim', icon: Send },
                ].map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setType(opt.id)}
                      className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-medium transition-colors ${
                        type === opt.id
                          ? 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 text-[var(--ink-muted)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <textarea
                required
                minLength={5}
                maxLength={500}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  type === 'bug'
                    ? 'Hangi adımda ne hata oldu? Kısaca anlat...'
                    : 'Bu araca ne eklenmesini istersin?'
                }
                className="w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 p-3 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)]/70 focus:border-[var(--ink-primary)] focus:outline-none"
              />

              <input
                type="text"
                maxLength={100}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="İsteğe bağlı: Kullanıcı adın"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3 py-2 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)]/70 focus:border-[var(--ink-primary)] focus:outline-none"
              />
              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                İletişim bilginiz yalnızca talebinize dönüş yapmak amacıyla işlenir; üçüncü taraflarla paylaşılmaz.
              </p>

              {status && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                    status.ok
                      ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  {status.ok && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{status.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || message.trim().length < 5}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--ink-primary)] py-2.5 text-xs font-semibold text-[var(--bg-primary)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Gönderiliyor...' : 'Yöneticiye İlet'}
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
