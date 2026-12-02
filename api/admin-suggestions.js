import crypto from 'node:crypto';
import {
  appendAuditLog,
  checkRateLimit,
  clearAuditLogs,
  getAllSuggestions,
  getAuditLogs,
  getClientIp,
  getFeedbackItems,
  getSiteConfig,
  getToolStats,
  getTopSearchQueries,
  getVisitorStats,
  hashIp,
  readJsonBody,
  saveAllSuggestions,
  saveFeedbackItems,
  saveSiteConfig,
  sendAdminPush,
  verifyAdminPassword,
} from './_lib/store.js';

const ALLOWED_STATUSES = new Set([
  'pending',
  'incelemede',
  'planlandi',
  'yapiliyor',
  'yayinda',
]);

const ALLOWED_CATEGORIES = new Set([
  'Siber Güvenlik',
  'Günlük Araç',
  'Geliştirici',
  'Tasarım',
  'Ağ & Performans',
  'Diğer',
]);

function getDeviceHint(req) {
  const ua = String(req.headers['user-agent'] || '');
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Bilinmeyen Cihaz';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const ipHash = hashIp(getClientIp(req));
  const deviceHint = getDeviceHint(req);
  const auth = verifyAdminPassword(req);
  if (auth.notConfigured) {
    return res.status(503).json({
      ok: false,
      error: 'ADMIN_PASSWORD ortam değişkeni Vercel üzerinde henüz tanımlanmamış.',
    });
  }
  if (!auth.ok) {
    const rl = await checkRateLimit(`admin-fail:${ipHash}`, 5, 900);
    const attemptNum = 5 - rl.remaining;
    await appendAuditLog({
      type: 'failed_login',
      detail: rl.allowed
        ? `Hatalı yönetici şifresi denemesi (${attemptNum}/5)`
        : '5 hatalı deneme aşıldı — IP 15 dk kilitlendi',
      ipHash,
    });
    if (rl.allowed) {
      await sendAdminPush('onAdminLogin', {
        title: `⚠️ Hatalı Admin Şifresi (${attemptNum}/5)`,
        body: `${deviceHint} cihazından yanlış şifre denendi (${ipHash.slice(0, 8)}).`,
        url: '/admin.html',
      });
    } else {
      const lockNotice = await checkRateLimit(`push-lock:${ipHash}`, 1, 900);
      if (lockNotice.allowed) {
        await sendAdminPush('onAdminLogin', {
          title: '🔒 Admin Girişi 15 Dk Kilitlendi',
          body: `${deviceHint} cihazı 5 hatalı deneme sınırını aştı (${ipHash.slice(0, 8)}).`,
          url: '/admin.html',
        });
      }
    }
    if (!rl.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'Çok fazla hatalı şifre denemesi. Güvenlik için 15 dakika kilitlendi.',
      });
    }
    return res.status(401).json({ ok: false, error: 'Yönetici şifresi hatalı.' });
  }

  if (req.method === 'GET') {
    try {
      const isManualLogin = req.headers['x-admin-login'] === '1';
      const isSavedSessionOrRefresh =
        req.headers['x-admin-session'] === '1' || req.headers['x-admin-refresh'] === '1';
      if (isManualLogin || !isSavedSessionOrRefresh) {
        await appendAuditLog({
          type: 'admin_login',
          detail: `Yönetici paneline giriş yapıldı (${deviceHint})`,
          ipHash,
        });
        await sendAdminPush('onAdminLogin', {
          title: '🔐 Admin Paneline Giriş Yapıldı',
          body: `${deviceHint} cihazından yönetim paneli açıldı (${ipHash.slice(0, 8)}).`,
          url: '/admin.html',
        });
      }
      const [
        { items, storageMode },
        config,
        stats,
        visitorStats,
        searchQueries,
        auditLogs,
        feedbackItems,
      ] = await Promise.all([
        getAllSuggestions(),
        getSiteConfig(),
        getToolStats(),
        getVisitorStats(7),
        getTopSearchQueries(12),
        getAuditLogs(),
        getFeedbackItems(),
      ]);

      const sorted = [...items].sort((a, b) => {
        if (a.approved !== b.approved) return a.approved ? 1 : -1;
        return (b.votes - a.votes) || (b.createdAt - a.createdAt);
      });

      return res.status(200).json({
        ok: true,
        items: sorted,
        storageMode,
        config,
        stats,
        visitorStats,
        searchQueries,
        auditLogs,
        feedbackItems,
      });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err?.message || 'Sunucu hatası' });
    }
  }

  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const { action } = body;

      if (action === 'update_config') {
        const saved = await saveSiteConfig({
          announcement: body.announcement,
          specialTheme: body.specialTheme,
          snowEnabled: body.snowEnabled,
          snowmanEnabled: body.snowmanEnabled,
          toolControls: body.toolControls,
          adminNotifications: body.adminNotifications,
        });
        const auditLogs = await appendAuditLog({
          type: 'config',
          detail: 'Site, duyuru veya bildirim ayarları güncellendi',
          ipHash,
        });
        return res.status(200).json({ ok: true, config: saved, auditLogs });
      }

      if (action === 'send_daily_summary') {
        const [vStats, tStats] = await Promise.all([getVisitorStats(7), getToolStats()]);
        const TOOL_LABELS = {
          cyberchef: 'Siber Şef',
          hashjwt: 'Hash & JWT',
          phishing: 'URL İnceleyici',
          exif: 'EXIF Silici',
          stego: 'Steganografi',
          pdf: 'PDF Aracı',
          secretnote: 'Şifreli Not',
          password: 'Parola & Sızıntı',
          vault: 'Dosya Kasası',
          currency: 'Döviz & Altın',
          qr: 'QR Kod',
          image: 'Görsel Sıkıştırıcı',
          color: 'Renk & Kontrast',
          speedtest: 'Hız Testi',
        };
        let topId = '';
        let topCount = 0;
        for (const [id, count] of Object.entries(tStats || {})) {
          if ((Number(count) || 0) > topCount) {
            topId = id;
            topCount = Number(count) || 0;
          }
        }
        const topPart =
          topId && topCount > 0
            ? ` En popüler araç: ${TOOL_LABELS[topId] || topId} (${topCount} açılma).`
            : '';
        const pushRes = await sendAdminPush(null, {
          title: 'Günlük Kora Özeti',
          body: `Bugün ${vStats.todayUnique} tekil ziyaretçi (${vStats.todayVisits} giriş).${topPart}`,
          url: '/admin.html',
          force: true,
        });
        return res.status(200).json({ ok: true, sent: pushRes?.sent || 0 });
      }

      if (action === 'toggle_feedback') {
        const prev = await getFeedbackItems();
        const updated = prev.map((f) =>
          f.id === body.id ? { ...f, resolved: !f.resolved } : f
        );
        await saveFeedbackItems(updated);
        return res.status(200).json({ ok: true, feedbackItems: updated });
      }

      if (action === 'delete_feedback') {
        const prev = await getFeedbackItems();
        const updated = prev.filter((f) => f.id !== body.id);
        await saveFeedbackItems(updated);
        return res.status(200).json({ ok: true, feedbackItems: updated });
      }

      if (action === 'clear_audit') {
        const auditLogs = await clearAuditLogs();
        return res.status(200).json({ ok: true, auditLogs });
      }

      if (action === 'bulk_delete_pending') {
        const { items } = await getAllSuggestions();
        const removedCount = items.filter((i) => !i.approved).length;
        const updated = items.filter((i) => i.approved);
        await saveAllSuggestions(updated);
        const auditLogs = await appendAuditLog({
          type: 'moderation',
          detail: `Onay bekleyen ${removedCount} öneri toplu silindi`,
          ipHash,
        });
        return res.status(200).json({ ok: true, items: updated, auditLogs });
      }

      if (action === 'create') {
        const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
        const description = typeof body.description === 'string' ? body.description.trim().slice(0, 260) : '';
        const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : 'Diğer';
        const status = ALLOWED_STATUSES.has(body.status) && body.status !== 'pending' ? body.status : 'incelemede';
        const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 180) : '';

        if (title.length < 3) {
          return res.status(400).json({ ok: false, error: 'Başlık en az 3 karakter olmalı.' });
        }

        const { items } = await getAllSuggestions();
        const newItem = {
          id: `sug-${crypto.randomUUID().slice(0, 8)}`,
          title,
          description,
          category,
          adminNote,
          votes: 0,
          approved: true,
          status,
          createdAt: Date.now(),
        };
        const updated = [newItem, ...items].slice(0, 200);
        await saveAllSuggestions(updated);
        const auditLogs = await appendAuditLog({
          type: 'moderation',
          detail: `Yeni öneri doğrudan eklendi: ${title}`,
          ipHash,
        });
        return res.status(200).json({ ok: true, items: updated, auditLogs });
      }

      const { id, status } = body;
      if (typeof id !== 'string' || !id) {
        return res.status(400).json({ ok: false, error: 'Geçersiz öneri kimliği.' });
      }

      const { items } = await getAllSuggestions();
      const exists = items.some((item) => item.id === id);
      if (!exists) {
        return res.status(404).json({ ok: false, error: 'Öneri bulunamadı.' });
      }

      let updated = items;
      if (action === 'delete') {
        updated = items.filter((item) => item.id !== id);
      } else if (action === 'approve') {
        const nextStatus = ALLOWED_STATUSES.has(status) && status !== 'pending' ? status : 'incelemede';
        updated = items.map((item) =>
          item.id === id ? { ...item, approved: true, status: nextStatus } : item
        );
      } else if (action === 'unapprove') {
        updated = items.map((item) =>
          item.id === id ? { ...item, approved: false, status: 'pending' } : item
        );
      } else if (action === 'status') {
        if (!ALLOWED_STATUSES.has(status)) {
          return res.status(400).json({ ok: false, error: 'Geçersiz durum.' });
        }
        updated = items.map((item) =>
          item.id === id
            ? { ...item, status, approved: status === 'pending' ? false : item.approved }
            : item
        );
      } else if (action === 'edit') {
        const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
        const description = typeof body.description === 'string' ? body.description.trim().slice(0, 260) : '';
        const category = ALLOWED_CATEGORIES.has(body.category) ? body.category : 'Diğer';
        const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 180) : '';
        if (title.length < 3) {
          return res.status(400).json({ ok: false, error: 'Başlık en az 3 karakter olmalı.' });
        }
        updated = items.map((item) =>
          item.id === id ? { ...item, title, description, category, adminNote } : item
        );
      } else {
        return res.status(400).json({ ok: false, error: 'Geçersiz işlem.' });
      }

      await saveAllSuggestions(updated);
      return res.status(200).json({ ok: true, items: updated });
    } catch (err) {
      return res.status(400).json({ ok: false, error: err?.message || 'İşlem başarısız' });
    }
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
