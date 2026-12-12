import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Disc3,
  Heart,
  Link2,
  ListMusic,
  Maximize2,
  MessageSquareQuote,
  Minimize2,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Server,
  Shuffle,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { showToast } from '../utils/toast';

const toast = {
  info: (m) => showToast(m, 'info'),
  success: (m) => showToast(m, 'success'),
  error: (m) => showToast(m, 'error'),
};

const BRIDGE_STORAGE_KEY = 'kora_music_bridge_url_v1';
const FAVORITES_STORAGE_KEY = 'kora_music_favorites_v1';
const DEFAULT_BRIDGE_URL = (
  import.meta.env.VITE_MUSIC_BRIDGE_URL || 'https://kora-music-bridge.onrender.com'
)
  .trim()
  .replace(/\/+$/, '');

const QUICK_GENRES = [
  'Türkçe Pop',
  'Sezen Aksu',
  'Tarkan',
  'Duman',
  'Adele',
  'The Weeknd',
  'Lo-Fi Chill',
  'Arabesk Klasikler',
];

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const s = Math.floor(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function loadSavedBridgeUrl() {
  try {
    return (localStorage.getItem(BRIDGE_STORAGE_KEY) || DEFAULT_BRIDGE_URL).trim().replace(/\/+$/, '');
  } catch {
    return DEFAULT_BRIDGE_URL;
  }
}

function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function KoraMusicTool({ theme = 'dark' }) {
  const isDark = theme === 'dark';

  const [bridgeUrl, setBridgeUrl] = useState(loadSavedBridgeUrl);
  const [bridgeInput, setBridgeInput] = useState(loadSavedBridgeUrl);
  const [bridgeStatus, setBridgeStatus] = useState('idle'); // idle | checking | ok | error
  const [showBridgeModal, setShowBridgeModal] = useState(false);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [activeTab, setActiveTab] = useState('discover'); // discover | queue | favorites

  const [queue, setQueue] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const [favorites, setFavorites] = useState(loadFavorites);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);

  // Tam Ekran BitChord Modu
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsPanel, setFsPanel] = useState('player'); // player | lyrics | queue
  const [ambientColors, setAmbientColors] = useState(['#0f3d2e', '#111827']);

  // Canlı Şarkı Sözleri
  const [lyricsData, setLyricsData] = useState({ synced: [], plain: [], loading: false });
  const lyricsScrollRef = useRef(null);
  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastStartedTrackIdRef = useRef('');

  const currentTrack = currentIdx >= 0 && currentIdx < queue.length ? queue[currentIdx] : null;

  // Başlangıçta köprüyü sessizce uyandır ve popüler parçaları getir
  useEffect(() => {
    if (bridgeUrl) {
      fetch(`${bridgeUrl}/health`, { signal: AbortSignal.timeout(8000) }).catch(() => {});
    }
    handleSearch('Türkçe Hit Müzik', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Favorileri kaydet
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites.slice(0, 100)));
    } catch {
      // ignore
    }
  }, [favorites]);

  // Albüm kapağından dinamik arka plan rengi çıkar
  useEffect(() => {
    if (!currentTrack?.thumbnail) {
      setAmbientColors(['#0d3b2e', '#0f172a']);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, 8, 8);
        const data = ctx.getImageData(0, 0, 8, 8).data;
        let r1 = 0, g1 = 0, b1 = 0, r2 = 0, g2 = 0, b2 = 0;
        for (let i = 0; i < 32; i++) {
          r1 += data[i * 4];
          g1 += data[i * 4 + 1];
          b1 += data[i * 4 + 2];
        }
        for (let i = 32; i < 64; i++) {
          r2 += data[i * 4];
          g2 += data[i * 4 + 1];
          b2 += data[i * 4 + 2];
        }
        const c1 = `rgb(${Math.round((r1 / 32) * 0.55)}, ${Math.round((g1 / 32) * 0.55)}, ${Math.round((b1 / 32) * 0.55)})`;
        const c2 = `rgb(${Math.round((r2 / 32) * 0.35)}, ${Math.round((g2 / 32) * 0.35)}, ${Math.round((b2 / 32) * 0.35)})`;
        setAmbientColors([c1, c2]);
      } catch {
        setAmbientColors(['#143b30', '#111827']);
      }
    };
    img.onerror = () => setAmbientColors(['#143b30', '#111827']);
    img.src = currentTrack.thumbnail;
  }, [currentTrack?.thumbnail]);

  // Şarkı değişince canlı sözleri çek
  useEffect(() => {
    if (!currentTrack) {
      setLyricsData({ synced: [], plain: [], loading: false });
      return;
    }
    let cancelled = false;
    setLyricsData({ synced: [], plain: [], loading: true });
    const params = new URLSearchParams({
      mode: 'lyrics',
      title: currentTrack.title || '',
      artist: currentTrack.artist || '',
      duration: String(currentTrack.durationSec || duration || 0),
    });
    fetch(`/api/music-search?${params.toString()}`)
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        setLyricsData({
          synced: Array.isArray(json?.synced) ? json.synced : [],
          plain: Array.isArray(json?.plain) ? json.plain : [],
          loading: false,
        });
      })
      .catch(() => {
        if (!cancelled) setLyricsData({ synced: [], plain: [], loading: false });
      });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  // Aktif şarkı sözü satırını bul
  const activeLyricIdx = useMemo(() => {
    if (!lyricsData.synced.length) return -1;
    let idx = -1;
    for (let i = 0; i < lyricsData.synced.length; i++) {
      if (currentTime >= lyricsData.synced[i].time - 0.15) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyricsData.synced, currentTime]);

  // Karaoke sözleri aktif satıra otomatik kaydır
  useEffect(() => {
    if (!isFullscreen || fsPanel !== 'lyrics' || activeLyricIdx < 0) return;
    const container = lyricsScrollRef.current;
    const activeEl = container?.querySelector(`[data-lyric-idx="${activeLyricIdx}"]`);
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIdx, isFullscreen, fsPanel]);

  const resolveStreamSrc = useCallback(
    (track) => {
      if (!track) return '';
      if (track.localUrl) return track.localUrl;
      if (track.source === 'audius' && track.streamUrl) return track.streamUrl;
      if ((track.source === 'youtube' || track.source === 'bridge') && bridgeUrl) {
        const vid = track.videoId || String(track.id).replace(/^yt:/, '');
        const titleClean = String(track.title || '').replace(/\(.*?\)|\[.*?\]/g, '').trim();
        const artistClean = String(track.artist || '').replace(/\s*-\s*Topic$/i, '').trim();
        const cleanQ = titleClean.includes(' - ') ? titleClean : `${titleClean} ${artistClean}`.trim();
        return `${bridgeUrl}/stream?id=${encodeURIComponent(vid)}&q=${encodeURIComponent(cleanQ)}`;
      }
      if (track.streamUrl) return track.streamUrl;
      return '';
    },
    [bridgeUrl]
  );

  const startTrackPlayback = useCallback(
    (track) => {
      const audio = audioRef.current;
      if (!audio || !track) return;
      const src = resolveStreamSrc(track);
      if (!src) {
        setIsPlaying(false);
        setIsLoadingAudio(false);
        toast.info('Bu parça için Ses Köprüsü URL’si gerekli.');
        setShowBridgeModal(true);
        return;
      }
      lastStartedTrackIdRef.current = track.id;
      setIsLoadingAudio(true);
      setCurrentTime(0);
      setDuration(track.durationSec || 0);
      audio.src = src;
      audio.volume = muted ? 0 : volume;
      audio.load();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setIsLoadingAudio(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setIsLoadingAudio(false);
          });
      }
    },
    [resolveStreamSrc, muted, volume]
  );

  // Şarkı çalma efekti (yalnızca tıklama dışı değişimlerde tetiklenir)
  useEffect(() => {
    if (!currentTrack) return;
    if (lastStartedTrackIdRef.current === currentTrack.id) return;
    startTrackPlayback(currentTrack);
  }, [currentTrack?.id, startTrackPlayback]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const handleNext = useCallback(() => {
    if (!queue.length) return;
    if (repeat && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }
    if (shuffle && queue.length > 1) {
      let next = Math.floor(Math.random() * queue.length);
      if (next === currentIdx) next = (currentIdx + 1) % queue.length;
      setCurrentIdx(next);
      return;
    }
    setCurrentIdx((prev) => (prev + 1 < queue.length ? prev + 1 : 0));
  }, [queue.length, repeat, shuffle, currentIdx]);

  const handlePrev = useCallback(() => {
    if (!queue.length) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    setCurrentIdx((prev) => (prev - 1 >= 0 ? prev - 1 : queue.length - 1));
  }, [queue.length]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  // Mobil Kilit Ekranı (Media Session API)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title || 'Kora Müzik',
        artist: currentTrack.artist || 'Kora Araçlar',
        album: 'Kora Müzik (Reklamsız)',
        artwork: currentTrack.thumbnail
          ? [{ src: currentTrack.thumbnail, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', togglePlay);
      navigator.mediaSession.setActionHandler('pause', togglePlay);
      navigator.mediaSession.setActionHandler('previoustrack', handlePrev);
      navigator.mediaSession.setActionHandler('nexttrack', handleNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (audioRef.current && Number.isFinite(details.seekTime)) {
          audioRef.current.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      });
    } catch {
      // ignore unsupported MediaSession handlers
    }
  }, [currentTrack, isPlaying, togglePlay, handlePrev, handleNext]);

  async function handleSearch(overrideQuery, silent = false) {
    const q = (overrideQuery ?? query).trim();
    if (!q) return;
    setSearching(true);
    if (!silent) setActiveTab('discover');

    try {
      // Hızlı arama: doğrudan /api/music-search (~250ms)
      const res = await fetch(`/api/music-search?q=${encodeURIComponent(q)}`);
      const json = await res.json();
      const combined = [
        ...(Array.isArray(json?.youtube) ? json.youtube : []),
        ...(Array.isArray(json?.audius) ? json.audius : []),
      ];
      if (combined.length > 0) {
        setResults(combined);
        setSearching(false);
        return;
      }

      if (bridgeUrl) {
        const bRes = await fetch(`${bridgeUrl}/search?q=${encodeURIComponent(q)}`, {
          signal: AbortSignal.timeout(7000),
        });
        if (bRes.ok) {
          const bJson = await bRes.json();
          if (Array.isArray(bJson?.results)) setResults(bJson.results);
        }
      }
    } catch {
      if (!silent) toast.error('Arama sırasında bağlantı hatası oluştu.');
    } finally {
      setSearching(false);
    }
  }

  function playTrackNow(track, listToQueue = null) {
    startTrackPlayback(track);
    if (listToQueue && listToQueue.length > 0) {
      const idx = listToQueue.findIndex((t) => t.id === track.id);
      setQueue(listToQueue);
      setCurrentIdx(idx >= 0 ? idx : 0);
      return;
    }
    const existing = queue.findIndex((t) => t.id === track.id);
    if (existing >= 0) {
      setCurrentIdx(existing);
    } else {
      const nextQueue = [...queue, track];
      setQueue(nextQueue);
      setCurrentIdx(nextQueue.length - 1);
    }
  }

  function addToQueue(track) {
    if (queue.some((t) => t.id === track.id)) {
      toast.info('Bu parça zaten sırada.');
      return;
    }
    setQueue((prev) => [...prev, track]);
    toast.success(`Sıraya eklendi: ${track.title}`);
  }

  function toggleFavorite(track) {
    setFavorites((prev) => {
      const exists = prev.some((t) => t.id === track.id);
      if (exists) {
        toast.info('Beğenilenlerden çıkarıldı.');
        return prev.filter((t) => t.id !== track.id);
      }
      toast.success('Beğenilenlere eklendi.');
      return [track, ...prev];
    });
  }

  function handleLocalFiles(files) {
    const valid = Array.from(files || []).filter((f) => f.type.startsWith('audio/'));
    if (!valid.length) return;
    const added = valid.map((f, i) => ({
      id: `local:${Date.now()}_${i}_${f.name}`,
      source: 'local',
      title: f.name.replace(/\.[^/.]+$/, ''),
      artist: 'Yerel Ses Dosyası',
      durationSec: 0,
      thumbnail: '',
      localUrl: URL.createObjectURL(f),
    }));
    setQueue((prev) => {
      const next = [...prev, ...added];
      if (currentIdx < 0) setCurrentIdx(prev.length);
      return next;
    });
    toast.success(`${added.length} yerel ses dosyası eklendi.`);
  }

  async function saveAndTestBridge() {
    const clean = bridgeInput.trim().replace(/\/+$/, '');
    setBridgeUrl(clean);
    try {
      if (clean) localStorage.setItem(BRIDGE_STORAGE_KEY, clean);
      else localStorage.removeItem(BRIDGE_STORAGE_KEY);
    } catch {
      // ignore
    }

    if (!clean) {
      setBridgeStatus('idle');
      toast.info('Ses köprüsü temizlendi (Audius + yerel mod).');
      return;
    }

    setBridgeStatus('checking');
    try {
      const res = await fetch(`${clean}/health`, { signal: AbortSignal.timeout(7000) });
      if (res.ok) {
        setBridgeStatus('ok');
        toast.success('Ses köprüsü bağlandı! Tüm şarkılar artık reklamsız ve kilit ekranı uyumlu.');
        setShowBridgeModal(false);
      } else {
        setBridgeStatus('error');
        toast.error('Köprü yanıt vermedi. URL ve Space durumunu kontrol edin.');
      }
    } catch {
      setBridgeStatus('error');
      toast.error('Köprüye ulaşılamadı. Space çalışıyor mu kontrol edin.');
    }
  }

  const seekTo = (sec) => {
    if (!audioRef.current || !Number.isFinite(sec)) return;
    audioRef.current.currentTime = Math.max(0, Math.min(duration || 9999, sec));
    setCurrentTime(sec);
  };

  const activeList = activeTab === 'queue' ? queue : activeTab === 'favorites' ? favorites : results;
  const currentLyricText = activeLyricIdx >= 0 ? lyricsData.synced[activeLyricIdx]?.text : '';

  return (
    <div className="relative mx-auto max-w-6xl space-y-5 pb-28">
      {/* Gizli HTML5 Audio (Arka plan & Kilit ekranı oynatımı için) */}
      <audio
        ref={audioRef}
        playsInline
        preload="auto"
        onTimeUpdate={(e) => {
          const ct = e.currentTarget.currentTime || 0;
          setCurrentTime(ct);
          const rawDur = e.currentTarget.duration;
          const trackDur = currentTrack?.durationSec || 0;
          const bestDur = Math.max(
            trackDur,
            Number.isFinite(rawDur) && (trackDur === 0 || rawDur >= trackDur * 0.7) ? rawDur : 0,
            ct
          );
          if (bestDur > 0) setDuration(bestDur);
        }}
        onLoadedMetadata={(e) => {
          const rawDur = e.currentTarget.duration;
          const trackDur = currentTrack?.durationSec || 0;
          const bestDur = Math.max(
            trackDur,
            Number.isFinite(rawDur) && (trackDur === 0 || rawDur >= trackDur * 0.7) ? rawDur : 0
          );
          setDuration(bestDur);
        }}
        onDurationChange={(e) => {
          const rawDur = e.currentTarget.duration;
          const trackDur = currentTrack?.durationSec || 0;
          const bestDur = Math.max(
            trackDur,
            Number.isFinite(rawDur) && (trackDur === 0 || rawDur >= trackDur * 0.7) ? rawDur : 0
          );
          if (bestDur > 0) setDuration(bestDur);
        }}
        onEnded={handleNext}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsLoadingAudio(false);
          setIsPlaying(false);
          toast.error('Ses akışı yüklenemedi. Farklı bir parça deneyin veya Ses Köprüsü durumunu kontrol edin.');
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e) => handleLocalFiles(e.target.files)}
      />

      {/* Üst Başlık & Ses Köprüsü Durumu */}
      <div
        className={`flex flex-col gap-4 rounded-3xl border p-5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between ${
          isDark ? 'border-white/10 bg-[#0d121a]/80' : 'border-black/10 bg-white/80'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25">
            <Music2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">Kora Müzik</h1>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                Reklamsız
              </span>
            </div>
            <p className={`text-xs ${isDark ? 'text-white/60' : 'text-black/60'}`}>
              Tam ekran oynatıcı, canlı senkronize şarkı sözleri ve mobilde kilit ekranında reklamsız müzik.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              isDark
                ? 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
                : 'border-black/15 bg-black/5 text-black/80 hover:bg-black/10'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            MP3 / FLAC Ekle
          </button>

          <button
            type="button"
            onClick={() => setShowBridgeModal(true)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              bridgeUrl
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            <Server className="h-3.5 w-3.5" />
            {bridgeUrl ? 'Ses Köprüsü Bağlı' : 'Ses Köprüsü Bağla'}
          </button>
        </div>
      </div>

      {/* Şu An Çalıyor Kartı (Her zaman görünür + Tam Ekran butonu) */}
      {currentTrack && (
        <div
          style={{
            background: `linear-gradient(135deg, ${ambientColors[0]}dd 0%, ${ambientColors[1]}ee 100%)`,
          }}
          className="relative overflow-hidden rounded-3xl border border-white/15 p-5 text-white shadow-2xl"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div
              onClick={() => setIsFullscreen(true)}
              className="group relative h-28 w-28 shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-black/40 shadow-xl ring-1 ring-white/20 sm:h-32 sm:w-32"
            >
              {currentTrack.thumbnail ? (
                <img src={currentTrack.thumbnail} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-400">
                  <Disc3 className={`h-10 w-10 ${isPlaying ? 'animate-spin' : ''}`} />
                </div>
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                <Maximize2 className="h-6 w-6 text-white" />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-lg font-extrabold sm:text-xl">{currentTrack.title}</div>
                  <div className="truncate text-xs font-medium text-white/70">{currentTrack.artist}</div>
                  {currentLyricText && (
                    <div className="mt-1 truncate text-xs font-semibold text-emerald-300">
                      ♪ {currentLyricText}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFsPanel('lyrics');
                      setIsFullscreen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25"
                  >
                    <MessageSquareQuote className="h-3.5 w-3.5" />
                    Sözler
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFsPanel('player');
                      setIsFullscreen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black shadow transition hover:scale-105"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    Tam Ekran
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-white"
                />
                <div className="flex items-center justify-between text-[11px] text-white/65">
                  <span>{formatTime(currentTime)}</span>
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={handlePrev} className="hover:text-white">
                      <SkipBack className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black shadow transition hover:scale-105"
                    >
                      {isLoadingAudio ? (
                        <Disc3 className="h-4 w-4 animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                      )}
                    </button>
                    <button type="button" onClick={handleNext} className="hover:text-white">
                      <SkipForward className="h-4 w-4" />
                    </button>
                  </div>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Arama Çubuğu & Hızlı Türler */}
      <div
        className={`space-y-3 rounded-3xl border p-4 backdrop-blur-xl ${
          isDark ? 'border-white/10 bg-[#0d121a]/70' : 'border-black/10 bg-white/75'
        }`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Şarkı, sanatçı veya albüm ara..."
              className={`w-full rounded-2xl border py-3 pl-11 pr-4 text-sm outline-none transition ${
                isDark
                  ? 'border-white/10 bg-black/35 text-white placeholder:text-white/40 focus:border-emerald-500/60'
                  : 'border-black/10 bg-black/5 text-black placeholder:text-black/40 focus:border-emerald-600'
              }`}
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {searching ? 'Aranıyor...' : 'Ara'}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setQuery(g);
                handleSearch(g);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                isDark
                  ? 'bg-white/5 text-white/70 hover:bg-white/15 hover:text-white'
                  : 'bg-black/5 text-black/70 hover:bg-black/10 hover:text-black'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Sekmeler */}
      <div className="flex items-center gap-2">
        {[
          { id: 'discover', label: `Sonuçlar (${results.length})` },
          { id: 'queue', label: `Sıra (${queue.length})` },
          { id: 'favorites', label: `Beğenilenler (${favorites.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              activeTab === tab.id
                ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                : isDark
                  ? 'bg-white/5 text-white/70 hover:bg-white/10'
                  : 'bg-black/5 text-black/70 hover:bg-black/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Parça Listesi */}
      <div
        className={`divide-y rounded-3xl border backdrop-blur-xl ${
          isDark
            ? 'divide-white/5 border-white/10 bg-[#0d121a]/75'
            : 'divide-black/5 border-black/10 bg-white/80'
        }`}
      >
        {activeList.length === 0 ? (
          <div className="py-14 text-center text-sm opacity-60">
            {activeTab === 'favorites'
              ? 'Henüz beğendiğin bir şarkı yok.'
              : activeTab === 'queue'
                ? 'Çalma sırası boş. Bir şarkı seçerek başlatabilirsin.'
                : 'Arama yaparak şarkı keşfedebilirsin.'}
          </div>
        ) : (
          activeList.map((track) => {
            const isCurrent = currentTrack?.id === track.id;
            const isFav = favorites.some((f) => f.id === track.id);
            const isPlayableDirect =
              track.source === 'audius' || track.source === 'local' || Boolean(bridgeUrl);

            return (
              <div
                key={track.id}
                onClick={() => playTrackNow(track, activeList)}
                className={`group flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition ${
                  isCurrent
                    ? isDark
                      ? 'bg-emerald-500/10'
                      : 'bg-emerald-500/10'
                    : isDark
                      ? 'hover:bg-white/5'
                      : 'hover:bg-black/5'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-black/30">
                    {track.thumbnail ? (
                      <img src={track.thumbnail} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-emerald-400">
                        <Disc3 className="h-6 w-6" />
                      </div>
                    )}
                    {isCurrent && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 text-emerald-400">
                        {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className={`truncate text-sm font-semibold ${isCurrent ? 'text-emerald-400' : ''}`}>
                      {track.title}
                    </div>
                    <div className="flex items-center gap-2 text-xs opacity-60">
                      <span className="truncate">{track.artist}</span>
                      {track.durationSec > 0 && <span>• {formatTime(track.durationSec)}</span>}
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          isPlayableDirect
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {track.source === 'audius'
                          ? 'Audius HD'
                          : track.source === 'local'
                            ? 'Yerel'
                            : bridgeUrl
                              ? 'Köprü HD'
                              : 'Köprü Gerekli'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(track)}
                    title="Beğen"
                    className={`rounded-full p-2 transition ${
                      isFav ? 'text-rose-500' : 'opacity-50 hover:opacity-100'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => addToQueue(track)}
                    title="Sıraya Ekle"
                    className="rounded-full p-2 opacity-60 transition hover:bg-white/10 hover:opacity-100"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Alt Mini Oynatıcı Bar */}
      {currentTrack && !isFullscreen && (
        <div
          className={`fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-4xl items-center justify-between gap-3 rounded-2xl border p-2.5 shadow-2xl backdrop-blur-2xl sm:inset-x-6 ${
            isDark
              ? 'border-white/15 bg-[#0c1118]/90 text-white'
              : 'border-black/10 bg-white/92 text-black'
          }`}
        >
          <div
            onClick={() => setIsFullscreen(true)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
          >
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-black/30">
              {currentTrack.thumbnail ? (
                <img src={currentTrack.thumbnail} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-emerald-400">
                  <Disc3 className="h-6 w-6" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold">{currentTrack.title}</div>
              <div className="truncate text-xs opacity-65">
                {currentLyricText || currentTrack.artist}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              className="hidden rounded-full p-2 opacity-75 transition hover:bg-white/10 hover:opacity-100 sm:inline-flex"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-black shadow-md transition hover:scale-105"
            >
              {isLoadingAudio ? (
                <Disc3 className="h-5 w-5 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-5 w-5" />
              ) : (
                <Play className="h-5 w-5 translate-x-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="rounded-full p-2 opacity-75 transition hover:bg-white/10 hover:opacity-100"
            >
              <SkipForward className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFsPanel('lyrics');
                setIsFullscreen(true);
              }}
              title="Sözler & Tam Ekran"
              className="rounded-full p-2 opacity-75 transition hover:bg-white/10 hover:opacity-100"
            >
              <MessageSquareQuote className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              title="Tam Ekran"
              className="rounded-full p-2 opacity-75 transition hover:bg-white/10 hover:opacity-100"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Tam Ekran Oynatıcı + Canlı Karaoke Sözler (Portal ile tam viewport) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isFullscreen && currentTrack && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.25 }}
            style={{
              background: `radial-gradient(circle at 22% 35%, ${ambientColors[0]} 0%, ${ambientColors[1]} 52%, #07090d 100%)`,
            }}
            className="fixed inset-0 z-50 flex h-[100dvh] flex-col justify-between overflow-hidden px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] text-white sm:px-10 sm:py-8"
          >
            {/* Üst Kapatma / Küçültme Çubuğu */}
            <div className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between">
              <div className="w-8" />
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                title="Tam Ekrandan Çık"
                className="group flex h-7 w-20 items-center justify-center"
              >
                <span className="h-1.5 w-12 rounded-full bg-white/30 transition group-hover:w-16 group-hover:bg-white/60" />
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="rounded-full bg-white/10 p-2 text-white/80 transition hover:bg-white/20 hover:text-white"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>

            {/* Ana 2 Sütunlu Düzen (Mobilde tek ekrana tam sığar) */}
            <div className="mx-auto my-auto grid w-full max-w-5xl grid-cols-1 items-center gap-3 py-1 md:grid-cols-2 md:gap-14 md:py-4">
              {/* Sol Sütun: Albüm Kapağı + Alt Kontroller */}
              <div className="flex flex-col items-center">
                <motion.div
                  animate={{ scale: isPlaying ? 1 : 0.96 }}
                  transition={{ type: 'spring', stiffness: 220, damping: 24 }}
                  className="aspect-square w-[44vw] max-w-[195px] overflow-hidden rounded-2xl bg-black/40 shadow-[0_24px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/15 sm:max-w-[260px] md:w-full md:max-w-[400px] md:rounded-3xl"
                >
                  {currentTrack.thumbnail ? (
                    <img
                      src={currentTrack.thumbnail}
                      alt={currentTrack.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-emerald-900/60 to-slate-900">
                      <Disc3 className={`h-24 w-24 text-emerald-400 ${isPlaying ? 'animate-spin' : ''}`} />
                    </div>
                  )}
                </motion.div>

                {/* Alt İkon Barı (Sözler / Çıkış / Sıra) */}
                <div className="mt-3 flex items-center gap-3 md:mt-7 md:gap-5">
                  <button
                    type="button"
                    onClick={() => setFsPanel((p) => (p === 'lyrics' ? 'player' : 'lyrics'))}
                    title="Şarkı Sözleri"
                    className={`rounded-xl p-2.5 transition md:rounded-2xl md:p-3 ${
                      fsPanel === 'lyrics'
                        ? 'bg-white text-black shadow-lg'
                        : 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    <MessageSquareQuote className="h-4 w-4 md:h-5 md:w-5" />
                  </button>

                  <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/85 backdrop-blur md:px-4 md:py-2 md:text-xs">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span className="hidden sm:inline">Arka Plan & Kilit Ekranı Hazır</span>
                    <span className="sm:hidden">Kilit Ekranı Hazır</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFsPanel((p) => (p === 'queue' ? 'player' : 'queue'))}
                    title="Çalma Sırası"
                    className={`rounded-xl p-2.5 transition md:rounded-2xl md:p-3 ${
                      fsPanel === 'queue'
                        ? 'bg-white text-black shadow-lg'
                        : 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    <ListMusic className="h-4 w-4 md:h-5 md:w-5" />
                  </button>
                </div>
              </div>

              {/* Sağ Sütun: Oynatıcı / Canlı Sözler / Sıra */}
              <div className="flex min-h-0 flex-col justify-center md:min-h-[380px]">
                {fsPanel === 'lyrics' ? (
                  <div className="flex h-[36dvh] flex-col md:h-[430px]">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-widest text-white/50">
                        Canlı Sözler
                      </span>
                      <button
                        type="button"
                        onClick={() => setFsPanel('player')}
                        className="text-xs font-semibold text-white/60 hover:text-white"
                      >
                        Oynatıcıya Dön
                      </button>
                    </div>
                    <div
                      ref={lyricsScrollRef}
                      className="flex-1 space-y-4 overflow-y-auto pr-2 [scrollbar-width:none]"
                    >
                      {lyricsData.loading ? (
                        <div className="py-20 text-center text-sm text-white/50">Sözler aranıyor...</div>
                      ) : lyricsData.synced.length > 0 ? (
                        lyricsData.synced.map((line, i) => {
                          const isActive = i === activeLyricIdx;
                          return (
                            <button
                              key={`${line.time}_${i}`}
                              data-lyric-idx={i}
                              type="button"
                              onClick={() => seekTo(line.time)}
                              className={`block w-full text-left text-2xl font-bold leading-snug transition-all duration-300 sm:text-3xl ${
                                isActive
                                  ? 'scale-[1.02] text-white drop-shadow-[0_2px_16px_rgba(255,255,255,0.35)]'
                                  : 'text-white/30 hover:text-white/65'
                              }`}
                            >
                              {line.text}
                            </button>
                          );
                        })
                      ) : lyricsData.plain.length > 0 ? (
                        lyricsData.plain.map((line, i) => (
                          <p key={i} className="text-xl font-semibold leading-relaxed text-white/75">
                            {line}
                          </p>
                        ))
                      ) : (
                        <div className="py-20 text-center text-sm text-white/50">
                          Bu parça için senkronize şarkı sözü bulunamadı.
                        </div>
                      )}
                    </div>
                  </div>
                ) : fsPanel === 'queue' ? (
                  <div className="flex h-[36dvh] flex-col md:h-[430px]">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-widest text-white/50">
                        Çalma Sırası ({queue.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setFsPanel('player')}
                        className="text-xs font-semibold text-white/60 hover:text-white"
                      >
                        Oynatıcıya Dön
                      </button>
                    </div>
                    <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                      {queue.map((qItem, idx) => (
                        <button
                          key={qItem.id}
                          type="button"
                          onClick={() => setCurrentIdx(idx)}
                          className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                            idx === currentIdx ? 'bg-white/20' : 'bg-white/5 hover:bg-white/10'
                          }`}
                        >
                          <img
                            src={qItem.thumbnail || ''}
                            alt=""
                            className="h-10 w-10 rounded-lg bg-black/40 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-bold">{qItem.title}</div>
                            <div className="truncate text-xs text-white/60">{qItem.artist}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 md:space-y-6">
                    <div className="flex items-start justify-between gap-3 md:gap-4">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-white/55 md:text-xs">
                          Şu An Çalıyor
                        </div>
                        <h2 className="mt-0.5 truncate text-xl font-extrabold tracking-tight md:mt-1 md:text-3xl">
                          {currentTrack.title}
                        </h2>
                        <p className="truncate text-base font-medium text-white/70">
                          {currentTrack.artist}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(currentTrack)}
                        className="rounded-full bg-white/10 p-3 transition hover:bg-white/20"
                      >
                        <Heart
                          className={`h-5 w-5 ${
                            favorites.some((f) => f.id === currentTrack.id)
                              ? 'fill-rose-500 text-rose-500'
                              : 'text-white/80'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Tek Satırlık Canlı Söz Önizlemesi (Videodaki gibi ilerleme çubuğunun üstünde) */}
                    <button
                      type="button"
                      onClick={() => setFsPanel('lyrics')}
                      className="block w-full truncate text-left text-sm font-medium text-white/75 transition hover:text-white"
                    >
                      {lyricsData.loading
                        ? 'Sözler yükleniyor...'
                        : currentLyricText || '♪ Sözleri tam ekranda görmek için tıkla'}
                    </button>

                    {/* İlerleme Çubuğu */}
                    <div className="space-y-1.5">
                      <input
                        type="range"
                        min={0}
                        max={duration || 100}
                        step={0.1}
                        value={Math.min(currentTime, duration || 100)}
                        onChange={(e) => seekTo(Number(e.target.value))}
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/25 accent-white"
                      />
                      <div className="flex justify-between text-xs font-medium text-white/60">
                        <span>{formatTime(currentTime)}</span>
                        <span>-{formatTime(Math.max(0, (duration || 0) - currentTime))}</span>
                      </div>
                    </div>

                    {/* Büyük Oynatma Kontrolleri */}
                    <div className="flex items-center justify-between px-2">
                      <button
                        type="button"
                        onClick={() => setShuffle((s) => !s)}
                        className={`rounded-full p-2.5 transition ${
                          shuffle ? 'text-emerald-400' : 'text-white/55 hover:text-white'
                        }`}
                      >
                        <Shuffle className="h-5 w-5" />
                      </button>

                      <button
                        type="button"
                        onClick={handlePrev}
                        className="rounded-full p-3 text-white/90 transition hover:scale-110"
                      >
                        <SkipBack className="h-8 w-8 fill-current" />
                      </button>

                      <button
                        type="button"
                        onClick={togglePlay}
                        className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black shadow-xl transition hover:scale-105"
                      >
                        {isLoadingAudio ? (
                          <Disc3 className="h-7 w-7 animate-spin" />
                        ) : isPlaying ? (
                          <Pause className="h-7 w-7 fill-current" />
                        ) : (
                          <Play className="h-7 w-7 translate-x-0.5 fill-current" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleNext}
                        className="rounded-full p-3 text-white/90 transition hover:scale-110"
                      >
                        <SkipForward className="h-8 w-8 fill-current" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setRepeat((r) => !r)}
                        className={`rounded-full p-2.5 transition ${
                          repeat ? 'text-emerald-400' : 'text-white/55 hover:text-white'
                        }`}
                      >
                        <Repeat className="h-5 w-5" />
                      </button>
                    </div>

                    {/* Ses Seviyesi */}
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="text-white/70 hover:text-white"
                      >
                        {muted || volume === 0 ? (
                          <VolumeX className="h-4 w-4" />
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={muted ? 0 : volume}
                        onChange={(e) => {
                          setMuted(false);
                          setVolume(Number(e.target.value));
                        }}
                        className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/25 accent-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}

      {/* Hugging Face Ses Köprüsü Kurulum Modalı */}
      <AnimatePresence>
        {showBridgeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className={`w-full max-w-lg space-y-4 rounded-3xl border p-6 shadow-2xl ${
                isDark
                  ? 'border-white/15 bg-[#101620] text-white'
                  : 'border-black/10 bg-white text-black'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Server className="h-5 w-5 text-emerald-400" />
                  <h3 className="text-lg font-bold">Ücretsiz Ses Köprüsü (Hugging Face)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBridgeModal(false)}
                  className="rounded-full p-1.5 opacity-60 hover:bg-white/10 hover:opacity-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-xs leading-relaxed opacity-75">
                Tüm popüler şarkıları <strong>%100 reklamsız</strong> ve{' '}
                <strong>mobilde kilit ekranında kesintisiz</strong> çalmak için kendi ücretsiz Hugging Face
                Docker Space URL’ni buraya bağlayabilirsin:
              </p>

              <ol className="list-inside list-decimal space-y-1.5 rounded-2xl bg-black/25 p-3.5 text-xs opacity-85">
                <li>
                  <span className="font-semibold">huggingface.co/new-space</span> üzerinden ücretsiz bir{' '}
                  <strong>Docker</strong> Space aç.
                </li>
                <li>
                  Projedeki <code className="text-emerald-400">hf-music-bridge/</code> klasöründeki{' '}
                  <code>Dockerfile</code>, <code>package.json</code> ve <code>server.js</code> dosyalarını
                  yükle.
                </li>
                <li>Space çalıştıktan sonra doğrudan URL’sini aşağıya yapıştır:</li>
              </ol>

              <div className="space-y-2">
                <label className="block text-xs font-semibold opacity-75">Ses Köprüsü URL’si</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
                    <input
                      type="url"
                      value={bridgeInput}
                      onChange={(e) => setBridgeInput(e.target.value)}
                      placeholder="https://kullanici-kora-music-bridge.hf.space"
                      className={`w-full rounded-xl border py-2.5 pl-10 pr-3 text-sm outline-none ${
                        isDark
                          ? 'border-white/15 bg-black/40 text-white focus:border-emerald-500'
                          : 'border-black/15 bg-black/5 text-black focus:border-emerald-600'
                      }`}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={saveAndTestBridge}
                    disabled={bridgeStatus === 'checking'}
                    className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
                  >
                    {bridgeStatus === 'checking' ? 'Test...' : 'Bağla'}
                  </button>
                </div>
                {bridgeStatus === 'ok' && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> Köprü aktif ve hazır!
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
