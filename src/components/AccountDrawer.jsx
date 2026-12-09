import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  Copy,
  DoorOpen,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  MessageSquare,
  Palette,
  PhoneCall,
  Send,
  Settings,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { accountPost, compressAvatarFile } from '../utils/accountClient';

const BG_PRESETS = ['#10b981', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444'];

function BadgePill({ badge, badgeLogo, badgeColor }) {
  if (!badge) return null;
  const color = badgeColor || '#f59e0b';
  return (
    <span
      style={{ borderColor: `${color}66`, backgroundColor: `${color}26` }}
      className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-white"
    >
      {badgeLogo?.startsWith('data:image/') ? (
        <img src={badgeLogo} alt="" className="h-3 w-3 rounded-sm object-cover" />
      ) : (
        <span>{badgeLogo || '✦'}</span>
      )}
      <span>{badge}</span>
    </span>
  );
}

function PasswordField({ className = '', ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${className} pr-10`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
        className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-white/45 transition-colors hover:bg-white/10 hover:text-white"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function AccountDrawer({
  open,
  onClose,
  accountState,
  onAccountUpdate,
  onOpenSettings,
  onInviteFriendToVoice,
  onRequestJoinVoice,
  initialDmFriend = null,
  initialAuthMode = null,
  currentToolLabel = 'Kora Araçlar',
  currentRoomCode = '',
}) {
  const user = accountState?.user || null;
  const friends = accountState?.friends || [];
  const requests = accountState?.requests || [];
  const dmByFriend = accountState?.dmUnread?.byFriend || {};

  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState('friends'); // 'friends' | 'settings'
  const [friendInput, setFriendInput] = useState('');
  const [friendMsg, setFriendMsg] = useState('');
  const [friendError, setFriendError] = useState('');
  const [invitedNorm, setInvitedNorm] = useState('');
  const [joinReqNorm, setJoinReqNorm] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [dmFriend, setDmFriend] = useState(null);
  const [dmMessages, setDmMessages] = useState([]);
  const [dmText, setDmText] = useState('');
  const [dmSending, setDmSending] = useState(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const [nameDraft, setNameDraft] = useState(null);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [passStatus, setPassStatus] = useState('');
  const [passError, setPassError] = useState('');
  const avatarInputRef = useRef(null);
  const dmEndRef = useRef(null);

  useEffect(() => {
    if (open && initialDmFriend && user) {
      setTab('friends');
      setDmFriend(initialDmFriend);
    }
  }, [open, initialDmFriend, user]);

  useEffect(() => {
    if (open && initialAuthMode && !user) {
      setAuthMode(initialAuthMode);
    }
  }, [open, initialAuthMode, user]);

  useEffect(() => {
    if (!open || !user || !dmFriend?.norm) return undefined;
    let active = true;
    const loadDm = async () => {
      const res = await accountPost('get_dm', { targetNorm: dmFriend.norm });
      if (active && res.ok && Array.isArray(res.messages)) {
        setDmMessages(res.messages);
        if (onAccountUpdate && accountState?.dmUnread?.byFriend?.[dmFriend.norm]) {
          const nextBy = { ...(accountState.dmUnread.byFriend || {}) };
          const removed = nextBy[dmFriend.norm] || 0;
          delete nextBy[dmFriend.norm];
          onAccountUpdate({
            ...accountState,
            dmUnread: {
              total: Math.max(0, (accountState.dmUnread.total || 0) - removed),
              byFriend: nextBy,
              latest: accountState.dmUnread.latest?.fromNorm === dmFriend.norm ? null : accountState.dmUnread.latest,
            },
          });
        }
      }
    };
    loadDm();
    const id = window.setInterval(loadDm, 1800);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [open, user, dmFriend?.norm]);

  useEffect(() => {
    if (dmFriend) {
      dmEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [dmMessages.length, dmFriend]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await accountPost(authMode, { username: username.trim(), password });
      if (!res.ok) {
        setAuthError(res.error || 'İşlem başarısız oldu.');
        return;
      }
      setPassword('');
      onAccountUpdate?.({
        user: res.user,
        friends: res.friends || [],
        requests: res.requests || [],
        invites: res.invites || [],
      });
    } catch {
      setAuthError('Sunucuya ulaşılamadı.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddFriend = async (e) => {
    e.preventDefault();
    const target = friendInput.trim();
    if (!target) return;
    setFriendError('');
    setFriendMsg('');
    const res = await accountPost('add_friend', { targetUsername: target });
    if (!res.ok) {
      setFriendError(res.error || 'Arkadaş eklenemedi.');
      return;
    }
    setFriendInput('');
    setFriendMsg(res.accepted ? 'Arkadaşlık onaylandı!' : 'Arkadaşlık isteği gönderildi!');
    onAccountUpdate?.({
      user: res.user,
      friends: res.friends || [],
      requests: res.requests || [],
      invites: res.invites || [],
    });
  };

  const handleRespondFriend = async (fromNorm, accept) => {
    const res = await accountPost('respond_friend', { fromNorm, accept });
    if (res.ok) {
      onAccountUpdate?.({
        user: res.user,
        friends: res.friends || [],
        requests: res.requests || [],
        invites: res.invites || [],
      });
    }
  };

  const handleRemoveFriend = async (targetNorm) => {
    const res = await accountPost('remove_friend', { targetNorm });
    if (res.ok) {
      onAccountUpdate?.({
        user: res.user,
        friends: res.friends || [],
        requests: res.requests || [],
        invites: res.invites || [],
      });
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileBusy(true);
    try {
      const dataUrl = await compressAvatarFile(file, 128);
      const res = await accountPost('update_profile', { avatar: dataUrl });
      if (res.ok) {
        onAccountUpdate?.({
          user: res.user,
          friends: res.friends || [],
          requests: res.requests || [],
          invites: res.invites || [],
        });
      }
    } catch {
      // ignore
    } finally {
      setProfileBusy(false);
    }
  };

  const handleProfilePatch = async (patch) => {
    setProfileBusy(true);
    try {
      const res = await accountPost('update_profile', patch);
      if (res.ok) {
        onAccountUpdate?.({
          user: res.user,
          friends: res.friends || [],
          requests: res.requests || [],
          invites: res.invites || [],
        });
      }
    } finally {
      setProfileBusy(false);
    }
  };

  const handleLogout = async () => {
    await accountPost('logout');
    onAccountUpdate?.({ user: null, friends: [], requests: [], invites: [] });
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[95] bg-black/55 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            aria-label="Hesap ve Menü"
            className="fixed inset-y-0 right-0 z-[100] flex w-[min(92vw,24rem)] flex-col border-l border-white/15 bg-[#0b0d14]/95 text-white shadow-2xl backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <span className="text-sm font-semibold tracking-tight text-white">
                {user ? 'Hesabım & Sosyal' : 'Kora Hesap'}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Menüyü kapat"
                className="cursor-pointer rounded-xl p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4">
              {!user ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError('');
                      }}
                      className={`cursor-pointer rounded-xl py-2 text-xs font-semibold transition-all ${
                        authMode === 'login' ? 'bg-white text-black' : 'text-white/65 hover:text-white'
                      }`}
                    >
                      Giriş Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthError('');
                      }}
                      className={`cursor-pointer rounded-xl py-2 text-xs font-semibold transition-all ${
                        authMode === 'register' ? 'bg-emerald-400 text-black' : 'text-white/65 hover:text-white'
                      }`}
                    >
                      Hesap Oluştur
                    </button>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-white/65">Kullanıcı Adı</label>
                      <input
                        type="text"
                        maxLength={20}
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Örn: lutfu"
                        className="w-full rounded-2xl border border-white/12 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-emerald-400/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-white/65">Şifre</label>
                      <PasswordField
                        maxLength={64}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="En az 4 karakter"
                        className="w-full rounded-2xl border border-white/12 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-emerald-400/60 focus:outline-none"
                      />
                    </div>

                    {authMode === 'register' && (
                      <div className="flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3 text-[11px] leading-relaxed text-amber-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <span>
                          Hesap kurtarma veya şifre sıfırlama özelliği şu an yoktur. Kullanıcı adını ve şifreni
                          unutmamaya dikkat et!
                        </span>
                      </div>
                    )}

                    {authError && (
                      <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                        {authError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-2.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      {authMode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                      {authBusy ? 'Bekle...' : authMode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur'}
                    </button>
                  </form>

                  <p className="text-center text-[11px] text-white/45">
                    Giriş yapmak isteğe bağlıdır; tüm araçları ve ses odalarını misafir olarak da kullanabilirsin.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Profile Card */}
                  <div
                    style={{
                      background: `linear-gradient(135deg, ${user.bgColor || '#10b981'}33, rgba(15,18,28,0.92))`,
                      borderColor: `${user.bgColor || '#10b981'}55`,
                    }}
                    className="flex items-center gap-3 rounded-2xl border p-3.5"
                  >
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.username}
                        className="h-12 w-12 shrink-0 rounded-2xl border border-white/20 object-cover"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: `${user.bgColor || '#10b981'}33` }}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 text-base font-bold text-white"
                      >
                        {user.username.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{user.username}</p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-white/75">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            user.showStatus ? 'bg-emerald-400' : 'bg-white/35'
                          }`}
                        />
                        <span className="truncate">
                          {!user.showStatus
                            ? 'Durum Gizli'
                            : currentRoomCode
                              ? `Seste · Oda ${currentRoomCode}`
                              : currentToolLabel}
                        </span>
                      </div>
                      {user.badge && (
                        <div className="mt-1">
                          <BadgePill badge={user.badge} badgeLogo={user.badgeLogo} badgeColor={user.badgeColor} />
                        </div>
                      )}
                      {user.friendId && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(user.friendId).catch(() => {});
                            setCopiedId(true);
                            window.setTimeout(() => setCopiedId(false), 1600);
                          }}
                          className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200 hover:bg-black/45"
                        >
                          <span>ID: {user.friendId}</span>
                          {copiedId ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3 text-white/60" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Drawer Tabs */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-1">
                    <button
                      type="button"
                      onClick={() => setTab('friends')}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
                        tab === 'friends' ? 'bg-white text-black' : 'text-white/65 hover:text-white'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      Arkadaşlar ({friends.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('settings')}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
                        tab === 'settings' ? 'bg-white text-black' : 'text-white/65 hover:text-white'
                      }`}
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Hesap Ayarları
                    </button>
                  </div>

                  {dmFriend ? (
                    <div className="flex h-[54vh] flex-col overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03]">
                      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDmFriend(null);
                            setDmMessages([]);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>{dmFriend.username}</span>
                        </button>
                        <span className="text-[10px] text-white/45">
                          {dmFriend.hidden ? 'Gizli' : dmFriend.online ? 'Çevrimiçi' : 'Çevrimdışı'}
                        </span>
                      </div>
                      <div className="flex-1 space-y-2 overflow-y-auto p-3">
                        {dmMessages.length === 0 ? (
                          <p className="py-10 text-center text-xs text-white/40">
                            Henüz mesaj yok. İlk mesajı sen gönder!
                          </p>
                        ) : (
                          dmMessages.map((m) => {
                            const isSelf = m.fromNorm === user.norm;
                            return (
                              <div
                                key={m.id}
                                className={`rounded-2xl border px-3 py-2 text-xs ${
                                  isSelf
                                    ? 'ml-8 border-emerald-400/25 bg-emerald-500/15 text-emerald-50'
                                    : 'mr-8 border-white/10 bg-black/35 text-white/90'
                                }`}
                              >
                                <p className="break-words">{m.text}</p>
                              </div>
                            );
                          })
                        )}
                        <div ref={dmEndRef} />
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const clean = dmText.trim();
                          if (!clean || dmSending) return;
                          setDmSending(true);
                          try {
                            const res = await accountPost('send_dm', {
                              targetNorm: dmFriend.norm,
                              text: clean,
                            });
                            if (res.ok && Array.isArray(res.messages)) {
                              setDmMessages(res.messages);
                              setDmText('');
                            }
                          } finally {
                            setDmSending(false);
                          }
                        }}
                        className="flex items-center gap-1.5 border-t border-white/10 p-2.5"
                      >
                        <input
                          type="text"
                          maxLength={500}
                          value={dmText}
                          onChange={(e) => setDmText(e.target.value)}
                          placeholder="Arkadaşına mesaj yaz..."
                          className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={dmSending || !dmText.trim()}
                          className="cursor-pointer rounded-xl bg-emerald-400 p-2 text-black hover:opacity-90 disabled:opacity-40"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  ) : tab === 'friends' ? (
                    <div className="space-y-3">
                      <form onSubmit={handleAddFriend} className="flex gap-1.5">
                        <input
                          type="text"
                          maxLength={20}
                          value={friendInput}
                          onChange={(e) => setFriendInput(e.target.value)}
                          placeholder="Kullanıcı adı veya Özel ID..."
                          className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-400 px-3 py-2 text-xs font-semibold text-black hover:opacity-90"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Ekle
                        </button>
                      </form>

                      {friendError && (
                        <p className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                          {friendError}
                        </p>
                      )}
                      {friendMsg && (
                        <p className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                          {friendMsg}
                        </p>
                      )}

                      {requests.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-amber-200">
                            Arkadaşlık İstekleri ({requests.length})
                          </p>
                          {requests.map((req) => (
                            <div
                              key={req.from}
                              className="flex items-center justify-between gap-2 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-3 py-2"
                            >
                              <span className="truncate text-xs font-semibold text-white">{req.fromName}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRespondFriend(req.from, true)}
                                  className="cursor-pointer rounded-lg bg-emerald-400 px-2 py-1 text-[10px] font-semibold text-black"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRespondFriend(req.from, false)}
                                  className="cursor-pointer rounded-lg bg-white/10 px-2 py-1 text-[10px] text-white/75"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="space-y-2">
                        {friends.length === 0 ? (
                          <p className="py-6 text-center text-xs text-white/45">
                            Henüz arkadaş eklemedin. Kullanıcı adını yazıp arkadaş ekleyebilirsin.
                          </p>
                        ) : (
                          friends.map((f) => (
                            <div
                              key={f.norm}
                              style={{
                                borderColor: f.online ? `${f.bgColor || '#10b981'}40` : 'rgba(255,255,255,0.1)',
                              }}
                              className="flex items-center gap-2.5 rounded-2xl border bg-white/[0.03] p-2.5"
                            >
                              {f.avatar ? (
                                <img
                                  src={f.avatar}
                                  alt={f.username}
                                  className="h-9 w-9 shrink-0 rounded-xl object-cover"
                                />
                              ) : (
                                <div
                                  style={{ backgroundColor: `${f.bgColor || '#10b981'}28` }}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                                >
                                  {f.username.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="truncate text-xs font-semibold text-white">{f.username}</p>
                                  <BadgePill badge={f.badge} badgeLogo={f.badgeLogo} badgeColor={f.badgeColor} />
                                </div>
                                <p className="flex items-center gap-1 truncate text-[10px] text-white/55">
                                  <span
                                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                      f.hidden
                                        ? 'bg-white/25'
                                        : f.roomCode
                                          ? 'bg-sky-400'
                                          : f.online
                                            ? 'bg-emerald-400'
                                            : 'bg-white/25'
                                    }`}
                                  />
                                  {f.hidden
                                    ? 'Gizli'
                                    : f.roomCode
                                      ? `Seste · Oda ${f.roomCode}`
                                      : f.online
                                        ? `Çevrimiçi · ${f.tool || 'Kora Araçlar'}`
                                        : 'Çevrimdışı'}
                                </p>
                              </div>
                              <button
                                type="button"
                                title="Mesaj Gönder"
                                onClick={() => {
                                  setDmMessages([]);
                                  setDmFriend(f);
                                }}
                                className="relative cursor-pointer rounded-xl border border-white/15 bg-white/5 px-2 py-1.5 text-[10px] font-semibold text-white/80 hover:bg-white/15 hover:text-white"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                                {(dmByFriend[f.norm] || 0) > 0 && (
                                  <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-bold text-black">
                                    {dmByFriend[f.norm]}
                                  </span>
                                )}
                              </button>
                              {f.roomCode && !f.hidden && (
                                <button
                                  type="button"
                                  title={`Oda ${f.roomCode} Katılma İsteği Yolla`}
                                  onClick={async () => {
                                    setJoinReqNorm(f.norm);
                                    if (onRequestJoinVoice) {
                                      await onRequestJoinVoice(f);
                                    } else {
                                      await accountPost('invite_friend', {
                                        targetNorm: f.norm,
                                        roomCode: f.roomCode,
                                        kind: 'join_request',
                                      });
                                    }
                                    window.setTimeout(() => setJoinReqNorm(''), 1800);
                                  }}
                                  className={`cursor-pointer rounded-xl border px-2 py-1.5 text-[10px] font-semibold transition-all ${
                                    joinReqNorm === f.norm
                                      ? 'border-sky-400/55 bg-sky-500/25 text-sky-100'
                                      : 'border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                                  }`}
                                >
                                  {joinReqNorm === f.norm ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    <DoorOpen className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                title="Ses Odasına Davet Et"
                                onClick={async () => {
                                  setInvitedNorm(f.norm);
                                  await onInviteFriendToVoice?.(f);
                                  window.setTimeout(() => setInvitedNorm(''), 1800);
                                }}
                                className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-[10px] font-semibold transition-all ${
                                  invitedNorm === f.norm
                                    ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-100'
                                    : 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                }`}
                              >
                                {invitedNorm === f.norm ? (
                                  <UserCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <PhoneCall className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Arkadaşlıktan Çıkar"
                                onClick={() => handleRemoveFriend(f.norm)}
                                className="cursor-pointer rounded-xl p-1.5 text-white/35 hover:bg-rose-500/15 hover:text-rose-200"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Display Name */}
                      <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                        <p className="text-xs font-semibold text-white">Görünen Ad</p>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={20}
                            value={nameDraft !== null ? nameDraft : user.username}
                            onChange={(e) => setNameDraft(e.target.value)}
                            placeholder="Yeni adın..."
                            className="flex-1 rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={profileBusy || !String(nameDraft !== null ? nameDraft : user.username).trim()}
                            onClick={async () => {
                              await handleProfilePatch({ username: String(nameDraft !== null ? nameDraft : user.username).trim() });
                              setNameDraft(null);
                            }}
                            className="cursor-pointer rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
                          >
                            Kaydet
                          </button>
                        </div>
                      </div>

                      {/* Avatar */}
                      <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                        <p className="text-xs font-semibold text-white">Profil Fotoğrafı</p>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={profileBusy}
                            onClick={() => avatarInputRef.current?.click()}
                            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white hover:bg-white/10"
                          >
                            <Camera className="h-3.5 w-3.5" />
                            Fotoğraf Seç
                          </button>
                          {user.avatar && (
                            <button
                              type="button"
                              disabled={profileBusy}
                              onClick={() => handleProfilePatch({ avatar: '' })}
                              className="cursor-pointer rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200"
                            >
                              Kaldır
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Background / Accent Color */}
                      <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                        <p className="text-xs font-semibold text-white">Profil Arka Plan Rengi</p>
                        <div className="flex flex-wrap items-center gap-2">
                          {BG_PRESETS.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => handleProfilePatch({ bgColor: hex })}
                              style={{ backgroundColor: hex }}
                              className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform ${
                                user.bgColor === hex ? 'scale-110 border-white' : 'border-transparent opacity-80'
                              }`}
                            />
                          ))}
                          <input
                            type="color"
                            value={user.bgColor || '#10b981'}
                            onChange={(e) => handleProfilePatch({ bgColor: e.target.value })}
                            className="h-7 w-9 cursor-pointer rounded-lg border border-white/20 bg-transparent"
                          />
                        </div>
                      </div>

                      {/* Privacy Toggle */}
                      <button
                        type="button"
                        onClick={() => handleProfilePatch({ showStatus: !user.showStatus })}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-left"
                      >
                        <div>
                          <p className="text-xs font-semibold text-white">Durumumu Göster</p>
                          <p className="text-[10px] text-white/55">
                            Çevrimiçi, ses odası ve kullandığın araç arkadaşlarına görünsün
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                            user.showStatus
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : 'bg-white/10 text-white/55'
                          }`}
                        >
                          {user.showStatus ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {user.showStatus ? 'Açık' : 'Gizli'}
                        </span>
                      </button>

                      {/* Change Password */}
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setPassStatus('');
                          setPassError('');
                          if (newPassword.length < 4) {
                            setPassError('Yeni şifre en az 4 karakter olmalıdır.');
                            return;
                          }
                          if (newPassword !== newPasswordConfirm) {
                            setPassError('Yeni şifreler birbiriyle eşleşmiyor.');
                            return;
                          }
                          setProfileBusy(true);
                          try {
                            const res = await accountPost('change_password', {
                              currentPassword: oldPassword,
                              newPassword,
                            });
                            if (!res?.ok) {
                              setPassError(res?.error || 'Şifre güncellenemedi.');
                              return;
                            }
                            onAccountUpdate?.({
                              user: res.user,
                              friends: res.friends || [],
                              requests: res.requests || [],
                              invites: res.invites || [],
                            });
                            setOldPassword('');
                            setNewPassword('');
                            setNewPasswordConfirm('');
                            setPassStatus('Şifren başarıyla güncellendi.');
                          } catch {
                            setPassError('Sunucuya ulaşılamadı.');
                          } finally {
                            setProfileBusy(false);
                          }
                        }}
                        className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                      >
                        <p className="text-xs font-semibold text-white">Şifre Değiştir</p>
                        {user.mustChangePassword && (
                          <p className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[10px] text-amber-200">
                            Tek kullanımlık geçici şifre ile giriş yaptın. Aşağıdan eski/geçici şifreni girip kendi şifreni belirleyebilirsin.
                          </p>
                        )}
                        <PasswordField
                          required
                          value={oldPassword}
                          onChange={(e) => setOldPassword(e.target.value)}
                          placeholder="Mevcut / Geçici şifre"
                          className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                        />
                        <PasswordField
                          required
                          minLength={4}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Yeni şifre (en az 4 karakter)"
                          className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                        />
                        <PasswordField
                          required
                          minLength={4}
                          value={newPasswordConfirm}
                          onChange={(e) => setNewPasswordConfirm(e.target.value)}
                          placeholder="Yeni şifre (tekrar)"
                          className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                        />
                        {passError && <p className="text-[11px] font-medium text-rose-300">{passError}</p>}
                        {passStatus && <p className="text-[11px] font-medium text-emerald-300">{passStatus}</p>}
                        <button
                          type="submit"
                          disabled={profileBusy}
                          className="w-full cursor-pointer rounded-xl border border-emerald-400/40 bg-emerald-500/20 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
                        >
                          Şifreyi Güncelle
                        </button>
                      </form>

                      <button
                        type="button"
                        onClick={handleLogout}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/15 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                      >
                        <LogOut className="h-4 w-4" />
                        Çıkış Yap
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Footer: Settings Button */}
            {onOpenSettings && (
              <div className="border-t border-white/10 p-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/5 py-2.5 text-xs font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Settings className="h-4 w-4" />
                  Ayarlar
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
