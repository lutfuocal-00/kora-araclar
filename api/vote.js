import {
  checkRateLimit,
  getActiveBan,
  getAllSuggestions,
  getClientIp,
  hasIpVoted,
  hashIp,
  markIpVoted,
  readJsonBody,
  resolveBanForRequest,
  saveAllSuggestions,
  sendAdminPush,
} from './_lib/store.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const ip = getClientIp(req);
    const ipHash = hashIp(ip);
    const ban = await resolveBanForRequest(req, res, ipHash);
    if (ban) {
      return res.status(403).json({
        ok: false,
        banned: true,
        error: 'Güvenlik ihlali nedeniyle oy verme işleminiz engellendi. (TCK m.243/244)',
      });
    }

    // Allow multiple devices on the same Wi-Fi while blocking bot flooding
    const rl = await checkRateLimit(`vote:${ipHash}`, 15, 900);
    if (!rl.allowed) {
      return res.status(429).json({
        ok: false,
        error: 'Çok fazla oy isteği gönderildi. Lütfen biraz bekleyin.',
      });
    }

    const body = await readJsonBody(req);
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!id) {
      return res.status(400).json({ ok: false, error: 'Öneri kimliği eksik.' });
    }

    const rawVoterId = typeof body.voterId === 'string' ? body.voterId.trim() : '';
    const validVoterId = /^[a-zA-Z0-9_-]{8,64}$/.test(rawVoterId) ? rawVoterId : null;
    const voterKey = validVoterId ? `dev:${hashIp(validVoterId)}` : `ip:${ipHash}`;

    const already = await hasIpVoted(id, voterKey);
    if (already) {
      return res.status(409).json({
        ok: false,
        alreadyVoted: true,
        error: 'Bu öneri için bu cihazdan zaten oy kullandınız.',
      });
    }

    const { items } = await getAllSuggestions();
    const target = items.find((item) => item.id === id && item.approved === true);
    if (!target) {
      return res.status(404).json({ ok: false, error: 'Onaylı öneri bulunamadı.' });
    }

    const updated = items.map((item) =>
      item.id === id ? { ...item, votes: (Number(item.votes) || 0) + 1 } : item
    );

    await saveAllSuggestions(updated);
    await markIpVoted(id, voterKey);

    const nextVotes = (Number(target.votes) || 0) + 1;
    await sendAdminPush('onNewVote', {
      title: 'Yeni Topluluk Oyu!',
      body: `${target.title} (${nextVotes} oy oldu)`,
      url: '/#admin',
    });

    return res.status(200).json({
      ok: true,
      id,
      votes: nextVotes,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Oy kaydedilemedi' });
  }
}
