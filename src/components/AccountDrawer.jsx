import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Camera,
  Check,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  Palette,
  PhoneCall,
  Settings,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { accountPost, compressAvatarFile } from '../utils/accountClient';

const BG_PRESETS = ['#10b981', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444'];

export default function AccountDrawer({
  open,
  onClose,
  accountState,
  onAccountUpdate,
  onOpenSettings,
  onInviteFriendToVoice,
  currentToolLabel = 'Kora Araçlar',
  currentRoomCode = '',
}) {
  const user = accountState?.user || null;
  const friends = accountState?.friends || [];
  const requests = accountState?.requests || [];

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
  const [profileBusy, setProfileBusy] = useState(false);
  const avatarInputRef = useRef(null);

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
                      <input
                        type="password"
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

                  {tab === 'friends' ? (
                    <div className="space-y-3">
                      <form onSubmit={handleAddFriend} className="flex gap-1.5">
                        <input
                          type="text"
                          maxLength={20}
                          value={friendInput}
                          onChange={(e) => setFriendInput(e.target.value)}
                          placeholder="Arkadaş kullanıcı adı..."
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
                                <p className="truncate text-xs font-semibold text-white">{f.username}</p>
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
