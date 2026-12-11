import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AccountDrawer from './AccountDrawer';
import { accountGetMe, accountPost, getAccountToken } from '../utils/accountClient';
import {
  AudioWaveform,
  Ban,
  BarChart3,
  Check,
  Copy,
  Crown,
  Disc3,
  Download,
  FileDown,
  HeadphoneOff,
  Headphones,
  Image as ImageIcon,
  KeyRound,
  Keyboard,
  Link2,
  ListMusic,
  Lock,
  Maximize2,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  Music2,
  Paperclip,
  Pause,
  PhoneCall,
  PhoneOff,
  PictureInPicture2,
  Play,
  Plus,
  Radio,
  Search,
  Send,
  Settings2,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  UserCheck,
  UserX,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    {
      urls: [
        'turn:a.relay.metered.ca:80',
        'turn:a.relay.metered.ca:80?transport=tcp',
        'turn:a.relay.metered.ca:443',
        'turns:a.relay.metered.ca:443?transport=tcp',
      ],
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
  iceCandidatePoolSize: 4,
};

function createFreshPeerId() {
  const fresh =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? `v-${crypto.randomUUID().slice(0, 12)}`
      : `v-${Math.random().toString(36).slice(2, 12)}`;
  try {
    sessionStorage.setItem('kora-ses-peer-id', fresh);
  } catch {
    // ignore
  }
  return fresh;
}

function getStablePeerId() {
  try {
    const saved = sessionStorage.getItem('kora-ses-peer-id');
    if (saved && /^[a-zA-Z0-9_-]{6,40}$/.test(saved)) return saved;
  } catch {
    // ignore
  }
  return createFreshPeerId();
}

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function formatKeyLabel(e) {
  if (e.code === 'Space') return 'Boşluk';
  if (e.code === 'ControlLeft' || e.code === 'ControlRight') return 'Ctrl';
  if (e.code === 'AltLeft' || e.code === 'AltRight') return 'Alt';
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'Shift';
  if (e.code === 'CapsLock') return 'CapsLock';
  if (e.key && e.key.length === 1) return e.key.toLocaleUpperCase('tr-TR');
  return e.code;
}

const AVATAR_TONES = [
  'from-emerald-500/35 to-teal-500/20 border-emerald-400/40 text-emerald-200',
  'from-sky-500/35 to-indigo-500/20 border-sky-400/40 text-sky-200',
  'from-amber-500/35 to-orange-500/20 border-amber-400/40 text-amber-200',
  'from-violet-500/35 to-fuchsia-500/20 border-violet-400/40 text-violet-200',
  'from-rose-500/35 to-pink-500/20 border-rose-400/40 text-rose-200',
];

const AVATAR_EMOJIS = ['', '🎧', '🎮', '🔥', '⚡', '🦊', '👾', '🎵', '🚀'];
const SOUNDBOARD_PRESETS = [
  { id: 'airhorn', label: 'Korna', emoji: '📣' },
  { id: 'clap', label: 'Alkış', emoji: '👏' },
  { id: 'bell', label: 'Zil', emoji: '🔔' },
  { id: 'drum', label: 'Davul', emoji: '🥁' },
  { id: 'tada', label: 'Tada!', emoji: '🎉' },
  { id: 'oof', label: 'Bip', emoji: '🔊' },
];

function formatElapsed(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function parseYouTubeId(input = '') {
  const raw = String(input || '').trim();
  if (!raw) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (u.hostname.includes('youtu.be')) {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : '';
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'embed') && /^[a-zA-Z0-9_-]{11}$/.test(parts[1] || '')) {
        return parts[1];
      }
    }
  } catch {
    return '';
  }
  return '';
}

function preferHighQualityOpusSdp(desc) {
  if (!desc?.sdp) return desc;
  const opusMatch = desc.sdp.match(/a=rtpmap:(\d+)\s+opus\/48000/i);
  const pt = opusMatch ? opusMatch[1] : '111';
  const fmtpRe = new RegExp(`a=fmtp:${pt} ([^\\r\\n]+)`, 'g');
  const sdp = desc.sdp.replace(fmtpRe, (_full, params) => {
    const parts = params
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('stereo=') && !s.startsWith('sprop-stereo=') && !s.startsWith('maxaveragebitrate=') && !s.startsWith('usedtx='));
    if (!parts.some((p) => p.startsWith('useinbandfec='))) parts.push('useinbandfec=1');
    if (!parts.some((p) => p.startsWith('maxplaybackrate='))) parts.push('maxplaybackrate=48000');
    if (!parts.some((p) => p.startsWith('sprop-maxcapturerate='))) parts.push('sprop-maxcapturerate=48000');
    parts.push('maxaveragebitrate=96000');
    parts.push('usedtx=0');
    return `a=fmtp:${pt} ${parts.join(';')}`;
  });
  return { type: desc.type, sdp };
}

function applyVoiceSenderQuality(sender, track) {
  if (track && 'contentHint' in track) {
    try {
      track.contentHint = 'speech';
    } catch {
      // ignore
    }
  }
  if (!sender?.getParameters || !sender?.setParameters) return;
  try {
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0].maxBitrate = 96000;
    sender.setParameters(params).catch(() => {});
  } catch {
    // ignore
  }
}

async function playSoundboardEffect(id, customDataUrl = '', volume = 0.8) {
  const vol = Math.max(0.05, Math.min(1, volume));
  if (customDataUrl) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const base64Part = String(customDataUrl).split(',')[1] || '';
      if (AudioCtx && base64Part) {
        const bin = atob(base64Part);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
        const audioBuf = await ctx.decodeAudioData(bytes.buffer.slice(0));
        const src = ctx.createBufferSource();
        src.buffer = audioBuf;
        const g = ctx.createGain();
        g.gain.value = vol;
        src.connect(g);
        g.connect(ctx.destination);
        src.onended = () => ctx.close().catch(() => {});
        src.start(0);
        return;
      }
    } catch {
      // fallback to HTMLAudioElement
    }
    try {
      const audio = new Audio(customDataUrl);
      audio.volume = vol;
      audio.play().catch(() => {});
      return;
    } catch {
      // ignore
    }
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = vol * 0.35;
    master.connect(ctx.destination);

    if (id === 'airhorn') {
      [440, 446, 554].forEach((freq) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.35, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 0.56);
      });
    } else if (id === 'bell') {
      [880, 1320].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);
        g.gain.setValueAtTime(0.45, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.6 + i * 0.08);
        osc.connect(g);
        g.connect(master);
        osc.start(now + i * 0.08);
        osc.stop(now + 0.65 + i * 0.08);
      });
    } else if (id === 'drum') {
      [0, 0.14, 0.28].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 2 ? 220 : 150, now + offset);
        osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.12);
        g.gain.setValueAtTime(0.7, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
        osc.connect(g);
        g.connect(master);
        osc.start(now + offset);
        osc.stop(now + offset + 0.15);
      });
    } else if (id === 'tada') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);
        g.gain.setValueAtTime(0.35, now + i * 0.07);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.45);
        osc.connect(g);
        g.connect(master);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.46);
      });
    } else if (id === 'clap') {
      [0, 0.09, 0.18, 0.27].forEach((offset) => {
        const bufferSize = ctx.sampleRate * 0.07;
        const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufferSize; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        src.connect(filter);
        filter.connect(master);
        src.start(now + offset);
      });
    } else {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.setValueAtTime(420, now + 0.09);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + 0.24);
    }
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    // ignore
  }
}

function toneForId(id = '') {
  let sum = 0;
  for (let i = 0; i < id.length; i += 1) sum += id.charCodeAt(i);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

function playTone(type = 'join') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    if (type === 'join') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    } else if (type === 'leave') {
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    } else {
      osc.frequency.setValueAtTime(680, now);
    }
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // ignore audio chime errors
  }
}

function renderMessageWithLinks(text) {
  if (!text) return null;
  const regex = /(https?:\/\/[^\s<>"']+)/gi;
  const parts = String(text).split(regex);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-emerald-300/75 underline-offset-2 hover:text-emerald-200"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function fileToPayload(file) {
  const isImage = file.type?.startsWith('image/');
  if (isImage) {
    try {
      const bitmap = await createImageBitmap(file);
      const maxDim = 1280;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0, w, h);
      bitmap.close?.();
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      if (dataUrl.length <= 620_000) {
        return { name: file.name, mime: 'image/jpeg', size: file.size, dataUrl };
      }
      const smallerUrl = canvas.toDataURL('image/jpeg', 0.55);
      return { name: file.name, mime: 'image/jpeg', size: file.size, dataUrl: smallerUrl };
    } catch {
      // fallback to raw reader
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        name: file.name,
        mime: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || ''),
      });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function isAppleTouchDevice() {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function RemoteAudioSink({ stream, volume = 1, deafened = false }) {
  const audioRef = useRef(null);
  const boostRef = useRef({ ctx: null, gain: null, stream: null });
  const wantedWebAudioRef = useRef(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream) return undefined;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    const tryPlay = () => {
      el.play?.().catch(() => {});
      const b = boostRef.current;
      if (b.ctx && (b.ctx.state === 'suspended' || b.ctx.state === 'interrupted')) {
        b.ctx
          .resume()
          .then(() => {
            if (wantedWebAudioRef.current && b.ctx?.state === 'running') {
              el.muted = true;
            }
          })
          .catch(() => {});
      }
    };
    tryPlay();
    const tracks = stream.getAudioTracks();
    tracks.forEach((t) => t.addEventListener('unmute', tryPlay));
    el.addEventListener('loadedmetadata', tryPlay);
    el.addEventListener('canplay', tryPlay);
    window.addEventListener('touchstart', tryPlay, { passive: true });
    window.addEventListener('touchend', tryPlay, { passive: true });
    window.addEventListener('pointerdown', tryPlay, { passive: true });
    return () => {
      tracks.forEach((t) => t.removeEventListener('unmute', tryPlay));
      el.removeEventListener('loadedmetadata', tryPlay);
      el.removeEventListener('canplay', tryPlay);
      window.removeEventListener('touchstart', tryPlay);
      window.removeEventListener('touchend', tryPlay);
      window.removeEventListener('pointerdown', tryPlay);
    };
  }, [stream]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream) return;

    if (deafened || volume <= 0.005) {
      wantedWebAudioRef.current = false;
      el.muted = true;
      el.volume = 0;
      if (boostRef.current.ctx) {
        boostRef.current.ctx.close().catch(() => {});
        boostRef.current = { ctx: null, gain: null, stream: null };
      }
      return;
    }

    const useWebAudio = volume > 1 || (isAppleTouchDevice() && Math.abs(volume - 1) > 0.01);
    wantedWebAudioRef.current = useWebAudio;

    if (!useWebAudio) {
      el.muted = false;
      el.volume = Math.max(0, Math.min(1, volume));
      if (boostRef.current.ctx) {
        boostRef.current.ctx.close().catch(() => {});
        boostRef.current = { ctx: null, gain: null, stream: null };
      }
      return;
    }

    // Use Web Audio GainNode + soft limiter for >100% boost OR custom volume on iOS Safari (where audio.volume is read-only)
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        el.muted = false;
        el.volume = Math.max(0, Math.min(1, volume));
        return;
      }
      if (!boostRef.current.ctx || boostRef.current.stream !== stream) {
        if (boostRef.current.ctx) {
          boostRef.current.ctx.close().catch(() => {});
        }
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const gain = ctx.createGain();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -6;
        compressor.knee.value = 12;
        compressor.ratio.value = 8;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.15;
        source.connect(gain);
        gain.connect(compressor);
        compressor.connect(ctx.destination);
        ctx.onstatechange = () => {
          if (audioRef.current && wantedWebAudioRef.current) {
            audioRef.current.muted = ctx.state === 'running';
          }
        };
        boostRef.current = { ctx, gain, stream };
      }
      const { ctx, gain } = boostRef.current;
      gain.gain.value = Math.max(0, Math.min(4.5, volume));
      if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
        ctx
          .resume()
          .then(() => {
            if (audioRef.current && wantedWebAudioRef.current) {
              audioRef.current.muted = ctx.state === 'running';
            }
          })
          .catch(() => {});
      }
      el.muted = ctx.state === 'running';
    } catch {
      el.muted = false;
      el.volume = Math.max(0, Math.min(1, volume));
    }
  }, [stream, volume, deafened]);

  useEffect(() => {
    return () => {
      if (boostRef.current.ctx) {
        boostRef.current.ctx.close().catch(() => {});
        boostRef.current = { ctx: null, gain: null, stream: null };
      }
    };
  }, []);

  return <audio ref={audioRef} autoPlay playsInline className="sr-only pointer-events-none" />;
}

function ScreenVideoTile({ stream, className = '' }) {
  const videoRef = useRef(null);
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !stream) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.play?.().catch(() => {});
  }, [stream]);

  return <video ref={videoRef} autoPlay playsInline muted className={className} />;
}

const AUDIO_PREFS_KEY = 'kora-ses-audio-prefs';

function loadAudioPrefs() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
    const legacyNr = Number(localStorage.getItem('kora-ses-nr-level'));
    if (Number.isFinite(legacyNr) && legacyNr >= 0 && legacyNr <= 100) {
      return { noiseReductionLevel: legacyNr };
    }
  } catch {
    // ignore
  }
  return {};
}

export default function VoiceRoomApp({ embedded = false }) {
  const [peerId, setPeerId] = useState(() => getStablePeerId());
  const [initialAudioPrefs] = useState(() => loadAudioPrefs());
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('kora-ses-name') || '';
    } catch {
      return '';
    }
  });
  const [roomInput, setRoomInput] = useState(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('oda') || '';
      return q.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    }
    return '';
  });
  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPassInput, setShowPassInput] = useState(false);

  // Active room session state
  const [inRoom, setInRoom] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');
  const [peers, setPeers] = useState([]);
  const [isHost, setIsHost] = useState(false);
  const [hostPeerId, setHostPeerId] = useState('');
  const [roomLocked, setRoomLocked] = useState(false);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [roomPasscode, setRoomPasscode] = useState('');
  const [copiedPass, setCopiedPass] = useState(false);
  const [joinRequests, setJoinRequests] = useState([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Kicked & Rejoin Request state
  const [kickedState, setKickedState] = useState(null); // { roomCode, status: 'idle'|'pending'|'rejected'|'banned'|'closed' }

  // Audio / Mic controls (NO auto permission on load!)
  const [micPermission, setMicPermission] = useState('idle'); // 'idle' | 'pending' | 'granted' | 'denied'
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [pushToTalk, setPushToTalk] = useState(() => Boolean(initialAudioPrefs.pushToTalk));
  const [pttDown, setPttDown] = useState(false);
  const [pttKey, setPttKey] = useState(() => {
    try {
      const raw = localStorage.getItem('kora-ses-ptt-key');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.code && parsed?.label) return parsed;
      }
    } catch {
      // ignore
    }
    return { code: 'Space', label: 'Boşluk' };
  });
  const [bindingPttKey, setBindingPttKey] = useState(false);
  const [noiseSuppression, setNoiseSuppression] = useState(() =>
    typeof initialAudioPrefs.noiseSuppression === 'boolean'
      ? initialAudioPrefs.noiseSuppression
      : true
  );
  const [noiseReductionLevel, setNoiseReductionLevel] = useState(() => {
    const saved = Number(initialAudioPrefs.noiseReductionLevel);
    return Number.isFinite(saved) && saved >= 0 && saved <= 100 ? saved : 65;
  });
  const [echoCancellation, setEchoCancellation] = useState(() =>
    typeof initialAudioPrefs.echoCancellation === 'boolean'
      ? initialAudioPrefs.echoCancellation
      : true
  );
  const [autoGainControl, setAutoGainControl] = useState(() =>
    typeof initialAudioPrefs.autoGainControl === 'boolean'
      ? initialAudioPrefs.autoGainControl
      : true
  );
  const [micGainPct, setMicGainPct] = useState(() => {
    const saved = Number(initialAudioPrefs.micGainPct);
    return Number.isFinite(saved) && saved >= 0 && saved <= 200 ? saved : 100;
  });
  const [masterVolPct, setMasterVolPct] = useState(() => {
    const saved = Number(initialAudioPrefs.masterVolPct);
    return Number.isFinite(saved) && saved >= 0 && saved <= 150 ? saved : 100;
  });
  const [soundFx, setSoundFx] = useState(() =>
    typeof initialAudioPrefs.soundFx === 'boolean' ? initialAudioPrefs.soundFx : true
  );
  const [micLevel, setMicLevel] = useState(0);
  const [selfSpeaking, setSelfSpeaking] = useState(false);
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState(() =>
    typeof initialAudioPrefs.selectedDeviceId === 'string'
      ? initialAudioPrefs.selectedDeviceId
      : ''
  );
  const [peerVolumes, setPeerVolumes] = useState({});
  const [remoteStreams, setRemoteStreams] = useState({});
  const [remoteExtraAudioStreams, setRemoteExtraAudioStreams] = useState({});
  const [remoteSpeaking, setRemoteSpeaking] = useState({});
  const [peerConnStates, setPeerConnStates] = useState({});
  const [screenSharing, setScreenSharing] = useState(false);
  const [localScreenStream, setLocalScreenStream] = useState(null);
  const [remoteScreenStreams, setRemoteScreenStreams] = useState({});
  const [focusedScreenPeer, setFocusedScreenPeer] = useState(null);
  const [screenExpanded, setScreenExpanded] = useState(false);
  const [forceLandscape, setForceLandscape] = useState(false);
  const [screenControlsVisible, setScreenControlsVisible] = useState(true);

  // Floating Overlay / Popup customization
  const [overlayPosition, setOverlayPosition] = useState(() =>
    ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(initialAudioPrefs.overlayPosition)
      ? initialAudioPrefs.overlayPosition
      : 'top-left'
  );
  const [overlayMode, setOverlayMode] = useState(() =>
    ['speaking', 'all', 'compact'].includes(initialAudioPrefs.overlayMode)
      ? initialAudioPrefs.overlayMode
      : 'speaking'
  );
  const [inAppPopupEnabled, setInAppPopupEnabled] = useState(() =>
    typeof initialAudioPrefs.inAppPopupEnabled === 'boolean' ? initialAudioPrefs.inAppPopupEnabled : true
  );
  const [inAppPopupDismissed, setInAppPopupDismissed] = useState(false);
  const [pipOpen, setPipOpen] = useState(false);

  // Avatar personalization (persisted)
  const [avatarEmoji, setAvatarEmoji] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kora-ses-profile') || '{}');
      return typeof raw.emoji === 'string' ? raw.emoji : '';
    } catch {
      return '';
    }
  });
  const [avatarTone, setAvatarTone] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem('kora-ses-profile') || '{}');
      return Number.isInteger(raw.tone) && raw.tone >= 0 && raw.tone <= 4 ? raw.tone : null;
    } catch {
      return null;
    }
  });

  // Soundboard, Watch Together, Polls, Whisper (DM), Click-only Room Stats
  const [showSoundboard, setShowSoundboard] = useState(false);
  const [customSounds, setCustomSounds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('kora-ses-sounds') || '[]');
      return Array.isArray(saved) ? saved.slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const soundFileInputRef = useRef(null);

  const [showPollModal, setShowPollModal] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [dmTargetId, setDmTargetId] = useState('');

  const [showRoomInfo, setShowRoomInfo] = useState(false);
  const [roomJoinedAt, setRoomJoinedAt] = useState(0);
  const [roomElapsedSec, setRoomElapsedSec] = useState(0);
  const [signalPingMs, setSignalPingMs] = useState(null);
  const [peerPings, setPeerPings] = useState({});

  // Admin-configured voice/music/soundboard controls
  const [voiceControls, setVoiceControls] = useState({
    musicEnabled: true,
    audiusEnabled: true,
    youtubeEnabled: true,
    disabledSoundboardIds: [],
    extraSoundboardEffects: [],
  });
  useEffect(() => {
    let active = true;
    const loadSiteCfg = async () => {
      try {
        const res = await fetch('/api/site-state');
        const data = await res.json();
        if (active && res.ok && data?.ok && data?.config?.voiceControls) {
          setVoiceControls({
            musicEnabled: data.config.voiceControls.musicEnabled !== false,
            audiusEnabled: data.config.voiceControls.audiusEnabled !== false,
            youtubeEnabled: data.config.voiceControls.youtubeEnabled !== false,
            disabledSoundboardIds: Array.isArray(data.config.voiceControls.disabledSoundboardIds)
              ? data.config.voiceControls.disabledSoundboardIds
              : [],
            extraSoundboardEffects: Array.isArray(data.config.voiceControls.extraSoundboardEffects)
              ? data.config.voiceControls.extraSoundboardEffects
              : [],
          });
        }
      } catch {
        // ignore
      }
    };
    loadSiteCfg();
    const timer = window.setInterval(loadSiteCfg, 45000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const activeSoundboardPresets = useMemo(() => {
    const disabled = new Set(voiceControls.disabledSoundboardIds || []);
    const base = SOUNDBOARD_PRESETS.filter((s) => !disabled.has(s.id));
    const extras = Array.isArray(voiceControls.extraSoundboardEffects)
      ? voiceControls.extraSoundboardEffects
      : [];
    return [...base, ...extras];
  }, [voiceControls]);

  // Synchronized BitChord-style Room Music Player
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  const [musicQuery, setMusicQuery] = useState('');
  const [musicSearching, setMusicSearching] = useState(false);
  const [musicSearchTab, setMusicSearchTab] = useState('audius'); // 'audius' | 'youtube'
  const [musicSearchResults, setMusicSearchResults] = useState({ audius: [], youtube: [] });
  const [musicTrack, setMusicTrack] = useState(null);
  const [musicQueue, setMusicQueue] = useState([]);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicPosition, setMusicPosition] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [musicUpdatedAt, setMusicUpdatedAt] = useState(0);
  const [musicOwnerPeerId, setMusicOwnerPeerId] = useState('');
  const [musicOwnerName, setMusicOwnerName] = useState('');
  const [musicVolumePct, setMusicVolumePct] = useState(() => {
    try {
      const v = Number(localStorage.getItem('kora-ses-music-vol'));
      return Number.isFinite(v) && v >= 0 && v <= 100 ? v : 65;
    } catch {
      return 65;
    }
  });
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicShuffle, setMusicShuffle] = useState(false);
  const [musicAutoContinue, setMusicAutoContinue] = useState(true);
  const [musicTabBroadcasting, setMusicTabBroadcasting] = useState(false);
  const [listenOnlyMode, setListenOnlyMode] = useState(false);
  const [ytMountVideoId, setYtMountVideoId] = useState('');
  const [musicError, setMusicError] = useState('');
  const musicAudioRef = useRef(null);
  const ytIframeRef = useRef(null);
  const musicFileInputRef = useRef(null);
  const musicTabStreamRef = useRef(null);
  const musicLocalFilesRef = useRef({});
  const musicWebAudioRef = useRef(null);
  const micDestRef = useRef(null);
  const musicMixNodeRef = useRef(null);
  const musicHistoryRef = useRef([]);
  const musicAnchorRef = useRef({ position: 0, updatedAt: 0 });
  const musicWakeSyncRef = useRef(null);
  const ytReadyRef = useRef(false);
  const ytLoadedVideoIdRef = useRef('');
  const ytLastHiddenChangeRef = useRef(false);
  const musicSyncRef = useRef({ track: null, queue: [], playing: false, position: 0, updatedAt: 0, ownerPeerId: '', ownerName: '' });

  // UI & Chat
  const [mobileTab, setMobileTab] = useState('voice'); // 'voice' | 'chat'
  const [showAudioPanel, setShowAudioPanel] = useState(false);
  const [chatText, setChatText] = useState('');
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const [sendingFile, setSendingFile] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [previewMedia, setPreviewMedia] = useState(null);
  const [recentRooms, setRecentRooms] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('kora-ses-recent-rooms') || '[]');
      return Array.isArray(saved) ? saved.slice(0, 4) : [];
    } catch {
      return [];
    }
  });
  const [fsToast, setFsToast] = useState(null);
  const [fsChatOpen, setFsChatOpen] = useState(false);
  const [fsToastDrag, setFsToastDrag] = useState({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });
  const fsToastTimerRef = useRef(null);
  const fsChatEndRef = useRef(null);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [accountInitialDmFriend, setAccountInitialDmFriend] = useState(null);
  const [accountState, setAccountState] = useState({ user: null, friends: [], requests: [], invites: [], dmUnread: null });
  const autoJoinedParamRef = useRef(false);

  // Refs for WebRTC & Web Audio
  const pcsRef = useRef({});
  const dcsRef = useRef({});
  const pendingIceRef = useRef({});
  const iceRestartTimersRef = useRef({});
  const signalQueueRef = useRef(Promise.resolve());
  const fileInputRef = useRef(null);
  const mediaInputRef = useRef(null);
  const chunkBufferRef = useRef({});
  const rawMicStreamRef = useRef(null);
  const processedStreamRef = useRef(null);
  const localScreenStreamRef = useRef(null);
  const pipCanvasRef = useRef(null);
  const pipVideoRef = useRef(null);
  const pipScreenVideoRef = useRef(null);
  const screenStageRef = useRef(null);
  const docPipWinRef = useRef(null);
  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const hpFilterRef = useRef(null);
  const hpFilter2Ref = useRef(null);
  const humNotchRef = useRef(null);
  const lpFilterRef = useRef(null);
  const analyserRef = useRef(null);
  const prevPeersRef = useRef([]);
  const chatEndRef = useRef(null);
  const wakeLockRef = useRef(null);
  const pollNowRef = useRef(null);
  const lastHiddenAtRef = useRef(0);
  const micRecoveryRef = useRef(null);
  const syncMicTrackRef = useRef(null);
  const autoPipRef = useRef(null);
  const stateRef = useRef({});

  const effectiveMicLive =
    micPermission === 'granted' && !muted && !deafened && (!pushToTalk || pttDown);

  stateRef.current = {
    inRoom,
    roomCode,
    peerId,
    name: name.trim() || 'Misafir',
    avatarEmoji,
    avatarTone,
    avatarPhoto: accountState.user?.avatar || '',
    badge: accountState.user?.badge || '',
    badgeLogo: accountState.user?.badgeLogo || '',
    badgeColor: accountState.user?.badgeColor || '',
    passcodeInput,
    muted: !effectiveMicLive,
    deafened,
    hasMic: micPermission === 'granted',
    speaking: selfSpeaking && effectiveMicLive,
    soundFx,
    masterVolPct,
    mobileTab,
    screenExpanded,
    fsChatOpen,
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (fsChatOpen) {
      fsChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, fsChatOpen]);

  useEffect(() => {
    if (!screenExpanded) {
      setFsToast(null);
      setFsChatOpen(false);
    }
  }, [screenExpanded]);

  useEffect(() => {
    if (mobileTab === 'chat') setUnreadCount(0);
  }, [mobileTab]);

  // Sync global room flag & browser leave/back confirmation
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__koraSesInRoom = inRoom;
    if (!inRoom) return undefined;

    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    let onStandalonePop = null;
    if (!embedded) {
      window.history.pushState({ koraSesGuard: true }, '');
      onStandalonePop = () => {
        if (stateRef.current.screenExpanded) {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          try {
            window.screen?.orientation?.unlock?.();
          } catch {
            // ignore
          }
          setScreenExpanded(false);
          setForceLandscape(false);
          setScreenControlsVisible(true);
          return;
        }
        window.history.pushState({ koraSesGuard: true }, '');
        setConfirmExitOpen(true);
      };
      window.addEventListener('popstate', onStandalonePop);
    }

    return () => {
      window.__koraSesInRoom = false;
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (onStandalonePop) window.removeEventListener('popstate', onStandalonePop);
    };
  }, [inRoom, embedded]);

  // Persist personal audio/mic preferences across sessions
  useEffect(() => {
    try {
      localStorage.setItem(
        AUDIO_PREFS_KEY,
        JSON.stringify({
          pushToTalk,
          noiseSuppression,
          noiseReductionLevel,
          echoCancellation,
          autoGainControl,
          micGainPct,
          masterVolPct,
          soundFx,
          selectedDeviceId,
          overlayPosition,
          overlayMode,
          inAppPopupEnabled,
        })
      );
      localStorage.setItem('kora-ses-nr-level', String(noiseReductionLevel));
    } catch {
      // ignore
    }
  }, [
    pushToTalk,
    noiseSuppression,
    noiseReductionLevel,
    echoCancellation,
    autoGainControl,
    micGainPct,
    masterVolPct,
    soundFx,
    selectedDeviceId,
    overlayPosition,
    overlayMode,
    inAppPopupEnabled,
  ]);

  // Apply mic track enabled, DSP noise reduction filters & GainNode live
  useEffect(() => {
    const nrFactor = noiseSuppression ? noiseReductionLevel / 100 : 0;
    const hpFreq = nrFactor > 0 ? 55 + nrFactor * 40 : 10;
    if (hpFilterRef.current) hpFilterRef.current.frequency.value = hpFreq;
    if (hpFilter2Ref.current) hpFilter2Ref.current.frequency.value = hpFreq;
    if (humNotchRef.current) humNotchRef.current.gain.value = nrFactor > 0 ? -4 * nrFactor : 0;
    if (lpFilterRef.current) {
      lpFilterRef.current.frequency.value = nrFactor > 0 ? 18500 - nrFactor * 3500 : 20000;
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = effectiveMicLive ? micGainPct / 100 : 0;
    }
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === 'suspended' && effectiveMicLive) {
      ctx.resume().catch(() => {});
    }
    const isHostMusicLive = Boolean(
      musicTabBroadcasting ||
        (musicTrack &&
          (musicTrack.source === 'audius' || musicTrack.source === 'local') &&
          musicOwnerPeerId === peerId &&
          musicPlaying)
    );
    const rawTrack = rawMicStreamRef.current?.getAudioTracks()?.[0];
    const procTrack = processedStreamRef.current?.getAudioTracks()?.[0];
    if (rawTrack) rawTrack.enabled = effectiveMicLive;
    if (procTrack) procTrack.enabled = effectiveMicLive || isHostMusicLive;

    const isForeground = typeof document === 'undefined' || document.visibilityState === 'visible';
    const dspReady = (isForeground || isHostMusicLive) && ctx?.state === 'running' && procTrack?.readyState === 'live';
    const customFilterWanted = noiseSuppression && noiseReductionLevel > 0 && noiseReductionLevel !== 65;
    const useDsp = (customFilterWanted || micGainPct !== 100 || isHostMusicLive) && dspReady;
    const preferredTrack = useDsp ? procTrack || rawTrack : rawTrack || procTrack;
    if (preferredTrack) {
      const tabTracks = musicTabStreamRef.current?.getAudioTracks() || [];
      const screenTracks = localScreenStreamRef.current?.getAudioTracks() || [];
      Object.values(pcsRef.current).forEach((pc) => {
        const sender =
          pc._koraMicSender ||
          pc.getSenders().find(
            (s) =>
              (s.track?.kind === 'audio' || !s.track) &&
              !tabTracks.includes(s.track) &&
              !screenTracks.includes(s.track)
          );
        if (sender && sender.track !== preferredTrack) {
          sender.replaceTrack(preferredTrack).catch(() => {});
        }
      });
    }
  }, [effectiveMicLive, micGainPct, noiseSuppression, noiseReductionLevel, musicTabBroadcasting, musicTrack, musicOwnerPeerId, peerId, musicPlaying]);

  syncMicTrackRef.current = () => {
    const rawTrack = rawMicStreamRef.current?.getAudioTracks()?.[0];
    const procTrack = processedStreamRef.current?.getAudioTracks()?.[0];
    const ctx = audioCtxRef.current;
    const curM = musicSyncRef.current;
    const isHostMusicLive = Boolean(
      musicTabStreamRef.current ||
        (curM?.track &&
          (curM.track.source === 'audius' || curM.track.source === 'local') &&
          curM.ownerPeerId === stateRef.current?.peerId &&
          curM.playing)
    );
    if (procTrack) procTrack.enabled = Boolean(stateRef.current?.muted ? isHostMusicLive : true);
    const isForeground = typeof document === 'undefined' || document.visibilityState === 'visible';
    const dspReady = (isForeground || isHostMusicLive) && ctx?.state === 'running' && procTrack?.readyState === 'live';
    const customFilterWanted = noiseSuppression && noiseReductionLevel > 0 && noiseReductionLevel !== 65;
    const useDsp = (customFilterWanted || micGainPct !== 100 || isHostMusicLive) && dspReady;
    const preferredTrack = useDsp ? procTrack || rawTrack : rawTrack || procTrack;
    if (preferredTrack) {
      const tabTracks = musicTabStreamRef.current?.getAudioTracks() || [];
      const screenTracks = localScreenStreamRef.current?.getAudioTracks() || [];
      Object.values(pcsRef.current).forEach((pc) => {
        const sender =
          pc._koraMicSender ||
          pc.getSenders().find(
            (s) =>
              (s.track?.kind === 'audio' || !s.track) &&
              !tabTracks.includes(s.track) &&
              !screenTracks.includes(s.track)
          );
        if (sender && sender.track !== preferredTrack) {
          sender.replaceTrack(preferredTrack).catch(() => {});
        }
      });
    }
  };

  // Unlock remote <audio> playback on user interaction (mobile Safari/Chrome policy)
  useEffect(() => {
    if (!inRoom) return undefined;
    const unlock = () => {
      document.querySelectorAll('audio').forEach((el) => {
        if (el.paused && el.srcObject) el.play?.().catch(() => {});
      });
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [inRoom]);

  // Background keepalive: AudioContext resume + WakeLock (avoid MediaSession so mobile uses Voice Call volume instead of Media volume)
  useEffect(() => {
    if (!inRoom) return undefined;

    const requestWake = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
        }
      } catch {
        // ignore
      }
    };
    requestWake();

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        lastHiddenAtRef.current = Date.now();
        syncMicTrackRef.current?.();
        autoPipRef.current?.();
        return;
      }
      if (audioCtxRef.current && (audioCtxRef.current.state === 'suspended' || audioCtxRef.current.state === 'interrupted')) {
        audioCtxRef.current.resume().then(() => syncMicTrackRef.current?.()).catch(() => {});
      }
      syncMicTrackRef.current?.();
      document.querySelectorAll('audio').forEach((el) => {
        if (el.paused && el.srcObject) el.play?.().catch(() => {});
      });
      if (document.visibilityState === 'visible') {
        requestWake();
        const rawTr = rawMicStreamRef.current?.getAudioTracks()?.[0];
        if (stateRef.current?.hasMic && (!rawTr || rawTr.readyState === 'ended')) {
          micRecoveryRef.current?.();
        }
        const wasHiddenLong = lastHiddenAtRef.current > 0 && Date.now() - lastHiddenAtRef.current > 6000;
        lastHiddenAtRef.current = 0;
        if (wasHiddenLong) {
          Object.entries(pcsRef.current).forEach(([id, pc]) => {
            if (
              pc.signalingState === 'closed' ||
              (pc.iceConnectionState !== 'connected' && pc.iceConnectionState !== 'completed')
            ) {
              try {
                pc.close();
              } catch {
                // ignore
              }
              delete pcsRef.current[id];
              delete dcsRef.current[id];
              delete pendingIceRef.current[id];
            }
          });
        }
        pollNowRef.current?.();
        musicWakeSyncRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
      wakeLockRef.current?.release?.().catch(() => {});
      wakeLockRef.current = null;
    };
  }, [inRoom]);

  // Push-to-Talk keybinding capture & active listener
  useEffect(() => {
    if (!bindingPttKey) return undefined;
    const capture = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setBindingPttKey(false);
        return;
      }
      const next = { code: e.code, label: formatKeyLabel(e) };
      setPttKey(next);
      setPushToTalk(true);
      setBindingPttKey(false);
      try {
        localStorage.setItem('kora-ses-ptt-key', JSON.stringify(next));
      } catch {
        // ignore
      }
    };
    window.addEventListener('keydown', capture, true);
    return () => window.removeEventListener('keydown', capture, true);
  }, [bindingPttKey]);

  useEffect(() => {
    if (!inRoom || !pushToTalk || bindingPttKey) {
      setPttDown(false);
      return undefined;
    }
    const down = (e) => {
      if (e.code === pttKey.code && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) {
        e.preventDefault();
        setPttDown(true);
      }
    };
    const up = (e) => {
      if (e.code === pttKey.code) {
        setPttDown(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', up);
    };
  }, [inRoom, pushToTalk, pttKey.code, bindingPttKey]);

  const stopMicrophone = useCallback(() => {
    if (rawMicStreamRef.current) {
      rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
      rawMicStreamRef.current = null;
    }
    if (processedStreamRef.current) {
      processedStreamRef.current.getTracks().forEach((t) => t.stop());
      processedStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    gainNodeRef.current = null;
    hpFilterRef.current = null;
    hpFilter2Ref.current = null;
    humNotchRef.current = null;
    lpFilterRef.current = null;
    analyserRef.current = null;
    micDestRef.current = null;
    musicMixNodeRef.current = null;
    setMicLevel(0);
    setSelfSpeaking(false);
    setMicPermission('idle');
  }, []);

  const attachLocalTrackToPeers = useCallback((stream) => {
    const track = stream?.getAudioTracks()?.[0];
    if (!track) return;
    const tabTracks = musicTabStreamRef.current?.getAudioTracks() || [];
    const screenTracks = localScreenStreamRef.current?.getAudioTracks() || [];
    Object.values(pcsRef.current).forEach((pc) => {
      const audioSender =
        pc._koraMicSender ||
        pc.getSenders().find(
          (s) =>
            (s.track?.kind === 'audio' || !s.track) &&
            !tabTracks.includes(s.track) &&
            !screenTracks.includes(s.track)
        );
      if (audioSender) {
        pc._koraMicSender = audioSender;
        audioSender.replaceTrack(track).then(() => applyVoiceSenderQuality(audioSender, track)).catch(() => {});
      } else {
        const created = pc.addTrack(track, stream);
        pc._koraMicSender = created;
        applyVoiceSenderQuality(created, track);
      }
    });
  }, []);

  // Explicit user-triggered microphone permission & Web Audio pipeline
  const enableMicrophone = useCallback(
    async (overrideDeviceId = selectedDeviceId, overrideOpts = null) => {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setError('Mikrofon izni için site HTTPS üzerinden açılmalıdır.');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Tarayıcın mikrofon API’sini desteklemiyor.');
        return;
      }
      setMicPermission('pending');
      setError('');
      try {
        const opts = overrideOpts || {
          noiseSuppression,
          echoCancellation,
          autoGainControl,
        };
        const audioConstraints = {
          noiseSuppression: opts.noiseSuppression,
          echoCancellation: opts.echoCancellation,
          autoGainControl: opts.autoGainControl,
          sampleRate: { ideal: 48000 },
          sampleSize: { ideal: 16 },
          channelCount: { ideal: 1 },
          ...(overrideDeviceId ? { deviceId: { exact: overrideDeviceId } } : {}),
        };

        let raw;
        try {
          raw = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
        } catch (firstErr) {
          if (
            firstErr?.name === 'OverconstrainedError' ||
            firstErr?.name === 'ConstraintNotSatisfiedError'
          ) {
            raw = await navigator.mediaDevices.getUserMedia({ audio: true });
          } else {
            throw firstErr;
          }
        }

        if (rawMicStreamRef.current) {
          rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
        }

        if (typeof navigator !== 'undefined' && navigator.audioSession) {
          try {
            navigator.audioSession.type = 'play-and-record';
          } catch {
            // ignore
          }
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        let ctx;
        try {
          ctx = new AudioCtx({ latencyHint: 'interactive', sampleRate: 48000 });
        } catch {
          ctx = new AudioCtx({ latencyHint: 'interactive' });
        }
        ctx.onstatechange = () => {
          if (ctx.state === 'suspended' && stateRef.current?.inRoom && !stateRef.current?.muted) {
            ctx.resume().catch(() => {});
          }
          syncMicTrackRef.current?.();
        };
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(raw);
        const nrFactor = opts.noiseSuppression ? noiseReductionLevel / 100 : 0;
        const hpFreq = nrFactor > 0 ? 55 + nrFactor * 40 : 10;
        const hpFilter = ctx.createBiquadFilter();
        hpFilter.type = 'highpass';
        hpFilter.frequency.value = hpFreq;

        const hpFilter2 = ctx.createBiquadFilter();
        hpFilter2.type = 'highpass';
        hpFilter2.frequency.value = hpFreq;

        const humNotch = ctx.createBiquadFilter();
        humNotch.type = 'lowshelf';
        humNotch.frequency.value = 160;
        humNotch.gain.value = nrFactor > 0 ? -4 * nrFactor : 0;

        const lpFilter = ctx.createBiquadFilter();
        lpFilter.type = 'lowpass';
        lpFilter.frequency.value = nrFactor > 0 ? 18500 - nrFactor * 3500 : 20000;

        const gainNode = ctx.createGain();
        gainNode.gain.value = !muted && !deafened ? micGainPct / 100 : 0;
        const micCompressor = ctx.createDynamicsCompressor();
        micCompressor.threshold.value = -16;
        micCompressor.knee.value = 24;
        micCompressor.ratio.value = 2.5;
        micCompressor.attack.value = 0.006;
        micCompressor.release.value = 0.18;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const dest = ctx.createMediaStreamDestination();

        source.connect(hpFilter);
        hpFilter.connect(hpFilter2);
        hpFilter2.connect(humNotch);
        humNotch.connect(lpFilter);
        lpFilter.connect(gainNode);
        source.connect(analyser);
        gainNode.connect(micCompressor);
        micCompressor.connect(dest);

        rawMicStreamRef.current = raw;
        processedStreamRef.current = dest.stream;
        audioCtxRef.current = ctx;
        micDestRef.current = dest;
        musicMixNodeRef.current = null;
        ctx.onstatechange = () => {
          syncMicTrackRef.current?.();
        };
        hpFilterRef.current = hpFilter;
        hpFilter2Ref.current = hpFilter2;
        humNotchRef.current = humNotch;
        lpFilterRef.current = lpFilter;
        gainNodeRef.current = gainNode;
        analyserRef.current = analyser;

        setMicPermission('granted');
        setMuted(false);
        const dspReady = ctx.state === 'running';
        const customFilterWanted = opts.noiseSuppression && noiseReductionLevel > 0 && noiseReductionLevel !== 65;
        const useDsp = (customFilterWanted || micGainPct !== 100) && dspReady;
        attachLocalTrackToPeers(useDsp ? dest.stream : raw);
        document.querySelectorAll('audio').forEach((el) => {
          if (el.paused && el.srcObject) el.play?.().catch(() => {});
        });

        try {
          const devs = await navigator.mediaDevices.enumerateDevices();
          setAudioDevices(devs.filter((d) => d.kind === 'audioinput'));
        } catch {
          // ignore
        }
      } catch (err) {
        setMicPermission('denied');
        if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          setError('Cihazda bağlı mikrofon bulunamadı.');
        } else if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setError(
            'Tarayıcı mikrofon iznini engelledi. Adres çubuğundaki kilit/ayar simgesinden Mikrofon’a "İzin ver" de.'
          );
        } else {
          setError(`Mikrofon açılamadı (${err?.name || 'Hata'}).`);
        }
      }
    },
    [
      selectedDeviceId,
      noiseSuppression,
      noiseReductionLevel,
      echoCancellation,
      autoGainControl,
      muted,
      deafened,
      micGainPct,
      attachLocalTrackToPeers,
    ]
  );

  micRecoveryRef.current = () => enableMicrophone(selectedDeviceId);

  // Live VU meter + self voice-activity detection (never gates or mutes gainNode)
  useEffect(() => {
    if (micPermission !== 'granted') return undefined;
    let raf = 0;
    const buf = new Uint8Array(128);
    const loop = () => {
      const an = analyserRef.current;
      if (an && stateRef.current && !stateRef.current.muted) {
        an.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i += 1) sum += buf[i];
        const avg = sum / buf.length;
        const pct = Math.min(100, Math.round((avg / 64) * 100));
        setMicLevel(pct);
        setSelfSpeaking(pct > 14);
      } else {
        setMicLevel(0);
        setSelfSpeaking(false);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [micPermission]);

  const sendSignal = useCallback((toPeerId, signalType, payload) => {
    const run = async () => {
      const st = stateRef.current;
      try {
        await fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'signal',
            peerId: st.peerId,
            fromName: st.name,
            roomCode: st.roomCode,
            toPeerId,
            signalType,
            payload,
          }),
        });
      } catch {
        // ignore
      }
    };
    if (signalType === 'offer' || signalType === 'answer' || signalType === 'ice') {
      const next = signalQueueRef.current.then(run, run);
      signalQueueRef.current = next;
      return next;
    }
    return run();
  }, []);

  const appendChat = useCallback((msg) => {
    setMessages((prev) => {
      if (msg.id && prev.some((m) => m.id === msg.id)) return prev;
      return [...prev.slice(-90), msg];
    });
    if (stateRef.current.mobileTab !== 'chat') {
      setUnreadCount((c) => c + 1);
    }
    if (stateRef.current.screenExpanded && !stateRef.current.fsChatOpen && !msg.self) {
      const preview = msg.isDm
        ? `Fısıltı: ${msg.text || ''}`
        : msg.poll
          ? `Anket: ${msg.poll.question || ''}`
          : msg.file
            ? `Dosya: ${msg.file.name || 'Ek'}`
            : msg.text || '';
      if (preview) {
        if (fsToastTimerRef.current) clearTimeout(fsToastTimerRef.current);
        setFsToastDrag({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });
        setFsToast({
          id: msg.id || `${Date.now()}`,
          author: msg.author || 'Misafir',
          preview: String(preview).slice(0, 110),
          isDm: Boolean(msg.isDm),
        });
        fsToastTimerRef.current = window.setTimeout(() => {
          setFsToast(null);
        }, 7000);
      }
    }
  }, []);

  const wireDataChannel = useCallback(
    (dc, remotePeerId, remoteName) => {
      dcsRef.current[remotePeerId] = dc;
      dc.onopen = () => {
        const cur = musicSyncRef.current;
        if (cur?.track) {
          const elapsed = cur.playing && cur.updatedAt ? (Date.now() - cur.updatedAt) / 1000 : 0;
          try {
            dc.send(
              JSON.stringify({
                type: 'music_sync',
                track: cur.track,
                queue: cur.queue || [],
                playing: cur.playing,
                position: (cur.position || 0) + elapsed,
                updatedAt: Date.now(),
                ownerPeerId: cur.ownerPeerId,
                ownerName: cur.ownerName,
              })
            );
            if (cur.track.source === 'local' && cur.track.fileId) {
              const localEntry = musicLocalFilesRef.current[cur.track.fileId];
              if (localEntry?.dataUrl) {
                const CHUNK = 16000;
                const total = Math.ceil(localEntry.dataUrl.length / CHUNK);
                for (let idx = 0; idx < total; idx += 1) {
                  dc.send(
                    JSON.stringify({
                      type: 'music_file_chunk',
                      fileId: cur.track.fileId,
                      name: localEntry.name,
                      mime: localEntry.mime,
                      idx,
                      total,
                      data: localEntry.dataUrl.slice(idx * CHUNK, (idx + 1) * CHUNK),
                    })
                  );
                }
              }
            }
          } catch {
            // ignore
          }
        }
      };
      dc.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if ((parsed?.type === 'chat' || parsed?.type === 'react' || parsed?.type === 'file') && (parsed.text || parsed.file)) {
            appendChat({
              id: parsed.id || `${Date.now()}-${remotePeerId}`,
              fromPeerId: remotePeerId,
              author: parsed.author || remoteName || 'Misafir',
              text: parsed.text ? String(parsed.text).slice(0, 500) : '',
              file: parsed.file || null,
              isReaction: parsed.type === 'react',
              ts: parsed.ts || Date.now(),
              self: false,
            });
          } else if (parsed?.type === 'soundboard' && parsed.id) {
            if (!stateRef.current.deafened) {
              playSoundboardEffect(
                parsed.id,
                parsed.dataUrl || '',
                (stateRef.current.masterVolPct ?? 100) / 100
              );
            }
          } else if (parsed?.type === 'sound_chunk' && parsed.id) {
            const buf = chunkBufferRef.current[parsed.id] || {
              chunks: new Array(parsed.total),
              count: 0,
            };
            if (!buf.chunks[parsed.idx]) {
              buf.chunks[parsed.idx] = parsed.data;
              buf.count += 1;
            }
            chunkBufferRef.current[parsed.id] = buf;
            if (buf.count === parsed.total) {
              const dataUrl = buf.chunks.join('');
              delete chunkBufferRef.current[parsed.id];
              if (!stateRef.current.deafened) {
                playSoundboardEffect(
                  parsed.soundId || parsed.id,
                  dataUrl,
                  (stateRef.current.masterVolPct ?? 100) / 100
                );
              }
            }
          } else if (parsed?.type === 'music_sync_request') {
            const cur = musicSyncRef.current;
            if (cur?.track && dc.readyState === 'open') {
              const elapsed = cur.playing && cur.updatedAt ? (Date.now() - cur.updatedAt) / 1000 : 0;
              try {
                dc.send(
                  JSON.stringify({
                    type: 'music_sync',
                    track: cur.track,
                    queue: cur.queue || [],
                    playing: cur.playing,
                    position: (cur.position || 0) + elapsed,
                    updatedAt: Date.now(),
                    ownerPeerId: cur.ownerPeerId,
                    ownerName: cur.ownerName,
                  })
                );
              } catch {
                // ignore
              }
            }
          } else if (parsed?.type === 'music_sync') {
            const syncPos = Number(parsed.position) || 0;
            const syncTs = Number(parsed.updatedAt) || Date.now();
            musicAnchorRef.current = { position: syncPos, updatedAt: syncTs };
            setMusicTrack(parsed.track || null);
            setMusicQueue(Array.isArray(parsed.queue) ? parsed.queue : []);
            setMusicPlaying(Boolean(parsed.playing));
            setMusicPosition(syncPos);
            setMusicDuration(Number(parsed.track?.durationSec) || 0);
            setMusicUpdatedAt(syncTs);
            setMusicOwnerPeerId(parsed.ownerPeerId || remotePeerId);
            setMusicOwnerName(parsed.ownerName || remoteName || 'Misafir');
            setMusicError('');
          } else if (parsed?.type === 'music_file_chunk' && parsed.fileId) {
            const key = `music:${parsed.fileId}`;
            const buf = chunkBufferRef.current[key] || {
              chunks: new Array(parsed.total),
              count: 0,
            };
            if (!buf.chunks[parsed.idx]) {
              buf.chunks[parsed.idx] = parsed.data;
              buf.count += 1;
            }
            chunkBufferRef.current[key] = buf;
            if (buf.count === parsed.total) {
              const dataUrl = buf.chunks.join('');
              delete chunkBufferRef.current[key];
              try {
                const b64 = dataUrl.split(',')[1] || '';
                const bin = atob(b64);
                const arr = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
                const blob = new Blob([arr], { type: parsed.mime || 'audio/mpeg' });
                const blobUrl = URL.createObjectURL(blob);
                musicLocalFilesRef.current[parsed.fileId] = {
                  name: parsed.name || 'Müzik',
                  mime: parsed.mime || 'audio/mpeg',
                  dataUrl,
                  blobUrl,
                };
                if (musicSyncRef.current?.track?.fileId === parsed.fileId && musicAudioRef.current) {
                  musicAudioRef.current.src = blobUrl;
                  if (musicSyncRef.current.playing) {
                    musicAudioRef.current.play().catch(() => {});
                  }
                }
              } catch {
                // ignore malformed chunk
              }
            }
          } else if (parsed?.type === 'poll' && parsed.poll) {
            appendChat({
              id: parsed.id || `poll-${Date.now()}`,
              fromPeerId: remotePeerId,
              author: parsed.author || remoteName || 'Misafir',
              text: '',
              poll: parsed.poll,
              ts: parsed.ts || Date.now(),
              self: false,
            });
          } else if (parsed?.type === 'poll_vote' && parsed.pollId) {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.poll?.id !== parsed.pollId) return m;
                const nextVotes = { ...(m.poll.votes || {}), [remotePeerId]: parsed.optionIdx };
                return { ...m, poll: { ...m.poll, votes: nextVotes } };
              })
            );
          } else if (parsed?.type === 'dm' && parsed.text) {
            appendChat({
              id: parsed.id || `${Date.now()}-${remotePeerId}`,
              fromPeerId: remotePeerId,
              author: parsed.author || remoteName || 'Misafir',
              text: String(parsed.text).slice(0, 500),
              dmFromName: parsed.author || remoteName || 'Misafir',
              isDm: true,
              ts: parsed.ts || Date.now(),
              self: false,
            });
          } else if (parsed?.type === 'file_chunk' && parsed.id) {
            const buf = chunkBufferRef.current[parsed.id] || {
              chunks: new Array(parsed.total),
              count: 0,
              meta: parsed,
            };
            if (!buf.chunks[parsed.idx]) {
              buf.chunks[parsed.idx] = parsed.data;
              buf.count += 1;
            }
            chunkBufferRef.current[parsed.id] = buf;
            if (buf.count === parsed.total) {
              const dataUrl = buf.chunks.join('');
              delete chunkBufferRef.current[parsed.id];
              appendChat({
                id: parsed.id,
                fromPeerId: remotePeerId,
                author: parsed.author || remoteName || 'Misafir',
                text: '',
                file: {
                  name: parsed.name,
                  mime: parsed.mime,
                  size: parsed.size,
                  dataUrl,
                },
                ts: parsed.ts || Date.now(),
                self: false,
              });
            }
          }
        } catch {
          // ignore
        }
      };
    },
    [appendChat]
  );

  const flushPendingIce = useCallback(async (rpId, pc) => {
    const queued = pendingIceRef.current[rpId];
    if (!queued?.length || !pc?.remoteDescription) return;
    delete pendingIceRef.current[rpId];
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale candidate
      }
    }
  }, []);

  const ensurePeerConnection = useCallback(
    async (remotePeer, shouldInitiate) => {
      const rpId = remotePeer.peerId;
      if (pcsRef.current[rpId]) return pcsRef.current[rpId];

      const pc = new RTCPeerConnection(ICE_CONFIG);
      pc._koraSettingUp = true;
      pcsRef.current[rpId] = pc;
      setPeerConnStates((prev) => ({ ...prev, [rpId]: 'connecting' }));

      const dspReady = audioCtxRef.current?.state === 'running';
      const customFilterWanted = noiseSuppression && noiseReductionLevel > 0 && noiseReductionLevel !== 65;
      const useDsp = (customFilterWanted || micGainPct !== 100) && dspReady;
      const localStream = useDsp
        ? processedStreamRef.current || rawMicStreamRef.current
        : rawMicStreamRef.current || processedStreamRef.current;
      const localTrack = localStream?.getAudioTracks()?.[0];
      if (localTrack) {
        pc._koraMicSender = pc.addTrack(localTrack, localStream);
        applyVoiceSenderQuality(pc._koraMicSender, localTrack);
      } else {
        pc._koraMicSender = pc.addTransceiver('audio', { direction: 'sendrecv' }).sender;
        applyVoiceSenderQuality(pc._koraMicSender, null);
      }
      if (localScreenStreamRef.current) {
        localScreenStreamRef.current.getTracks().forEach((stTrack) => {
          pc.addTrack(stTrack, localScreenStreamRef.current);
        });
      }
      if (musicTabStreamRef.current) {
        musicTabStreamRef.current.getAudioTracks().forEach((mTrack) => {
          pc._koraMusicSender = pc.addTrack(mTrack, musicTabStreamRef.current);
        });
      } else if (musicWebAudioRef.current?.dest?.stream) {
        musicWebAudioRef.current.dest.stream.getAudioTracks().forEach((mTrack) => {
          pc._koraMusicSender = pc.addTrack(mTrack, musicWebAudioRef.current.dest.stream);
        });
      }

      pc.ontrack = (ev) => {
        const stream = ev.streams?.[0] || new MediaStream([ev.track]);
        if (ev.track.kind === 'video') {
          setRemoteScreenStreams((prev) => ({ ...prev, [rpId]: stream }));
          ev.track.onended = () => {
            setRemoteScreenStreams((prev) => {
              const copy = { ...prev };
              delete copy[rpId];
              return copy;
            });
          };
        } else {
          // Never overwrite peer's primary voice stream when tab/screen audio track arrives
          setRemoteStreams((prev) => {
            const existing = prev[rpId];
            if (!existing || existing.id === stream.id || existing.getAudioTracks().every((t) => t.readyState === 'ended')) {
              return { ...prev, [rpId]: stream };
            }
            const extraKey = `${rpId}:${ev.track.id}`;
            setRemoteExtraAudioStreams((exPrev) => ({ ...exPrev, [extraKey]: stream }));
            ev.track.onended = () => {
              setRemoteExtraAudioStreams((exPrev) => {
                const copy = { ...exPrev };
                delete copy[extraKey];
                return copy;
              });
            };
            return prev;
          });
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(rpId, 'ice', ev.candidate);
        }
      };

      pc.onnegotiationneeded = async () => {
        if (pc._koraSettingUp) return;
        try {
          if (pc.signalingState !== 'stable') return;
          const offer = preferHighQualityOpusSdp(await pc.createOffer());
          await pc.setLocalDescription(offer);
          sendSignal(rpId, 'offer', pc.localDescription);
        } catch {
          // ignore
        }
      };

      const updateIceUi = () => {
        const st = pc.iceConnectionState;
        const mapped =
          st === 'connected' || st === 'completed'
            ? 'connected'
            : st === 'failed'
              ? 'failed'
              : st === 'disconnected'
                ? 'reconnecting'
                : 'connecting';
        setPeerConnStates((prev) => (prev[rpId] === mapped ? prev : { ...prev, [rpId]: mapped }));

        if (st === 'connected' || st === 'completed') {
          if (iceRestartTimersRef.current[rpId]) {
            clearTimeout(iceRestartTimersRef.current[rpId]);
            delete iceRestartTimersRef.current[rpId];
          }
        } else if (!iceRestartTimersRef.current[rpId]) {
          const delay = st === 'failed' ? 600 : st === 'disconnected' ? 3200 : 6000;
          iceRestartTimersRef.current[rpId] = setTimeout(async () => {
            delete iceRestartTimersRef.current[rpId];
            const cur = pcsRef.current[rpId];
            if (!cur || cur !== pc) return;
            if (cur.iceConnectionState === 'connected' || cur.iceConnectionState === 'completed') return;
            try {
              if (stateRef.current.peerId < rpId && cur.signalingState === 'stable') {
                cur.restartIce?.();
                const offer = await cur.createOffer({ iceRestart: true });
                await cur.setLocalDescription(offer);
                sendSignal(rpId, 'offer', cur.localDescription);
              }
            } catch {
              // ignore
            }
          }, delay);
        }
      };

      pc.oniceconnectionstatechange = updateIceUi;
      pc.onconnectionstatechange = () => {
        updateIceUi();
        if (['failed', 'closed'].includes(pc.connectionState)) {
          setRemoteStreams((prev) => {
            const next = { ...prev };
            delete next[rpId];
            return next;
          });
          setRemoteExtraAudioStreams((prev) => {
            const next = { ...prev };
            Object.keys(next).forEach((k) => {
              if (k.startsWith(`${rpId}:`)) delete next[k];
            });
            return next;
          });
        }
      };

      pc.ondatachannel = (ev) => {
        wireDataChannel(ev.channel, rpId, remotePeer.name);
      };

      if (shouldInitiate) {
        const dc = pc.createDataChannel('kora-chat');
        wireDataChannel(dc, rpId, remotePeer.name);
        try {
          const offer = preferHighQualityOpusSdp(await pc.createOffer());
          await pc.setLocalDescription(offer);
          sendSignal(rpId, 'offer', pc.localDescription);
        } catch {
          // ignore
        }
      }
      pc._koraSettingUp = false;
      updateIceUi();

      return pc;
    },
    [sendSignal, wireDataChannel, micGainPct, noiseSuppression, noiseReductionLevel]
  );

  const cleanupRoom = useCallback(
    async (notifyServer = true) => {
      const st = stateRef.current;
      if (notifyServer && st.roomCode) {
        fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'leave',
            peerId: st.peerId,
            roomCode: st.roomCode,
          }),
        }).catch(() => {});
      }
      Object.values(dcsRef.current).forEach((dc) => {
        try {
          dc.close();
        } catch {
          // ignore
        }
      });
      dcsRef.current = {};
      Object.values(pcsRef.current).forEach((pc) => {
        try {
          pc.close();
        } catch {
          // ignore
        }
      });
      Object.values(iceRestartTimersRef.current).forEach((t) => clearTimeout(t));
      iceRestartTimersRef.current = {};
      pendingIceRef.current = {};
      pcsRef.current = {};
      if (localScreenStreamRef.current) {
        localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
        localScreenStreamRef.current = null;
      }
      if (musicTabStreamRef.current) {
        musicTabStreamRef.current.getTracks().forEach((t) => t.stop());
        musicTabStreamRef.current = null;
      }
      if (musicWebAudioRef.current?.ctx) {
        musicWebAudioRef.current.ctx.close().catch(() => {});
        musicWebAudioRef.current = null;
      }
      Object.values(musicLocalFilesRef.current).forEach((entry) => {
        if (entry?.blobUrl) URL.revokeObjectURL(entry.blobUrl);
      });
      musicLocalFilesRef.current = {};
      musicHistoryRef.current = [];
      setMusicTabBroadcasting(false);
      setListenOnlyMode(false);
      setMusicTrack(null);
      setMusicQueue([]);
      setMusicPlaying(false);
      setMusicPosition(0);
      setMusicDuration(0);
      setShowMusicPlayer(false);
      setLocalScreenStream(null);
      setScreenSharing(false);
      setRemoteScreenStreams({});
      setFocusedScreenPeer(null);
      setScreenExpanded(false);
      if (typeof document !== 'undefined' && document.pictureInPictureElement) {
        document.exitPictureInPicture().catch(() => {});
      }
      if (docPipWinRef.current && !docPipWinRef.current.closed) {
        docPipWinRef.current.close();
        docPipWinRef.current = null;
      }
      setPipOpen(false);
      stopMicrophone();
      setRemoteStreams({});
      setRemoteExtraAudioStreams({});
      setRemoteSpeaking({});
      setPeerConnStates({});
      setPeers([]);
      setJoinRequests([]);
      prevPeersRef.current = [];
      setMessages([]);
      setInRoom(false);
      setRoomCode('');
      setRoomPasscode('');
      setCopiedPass(false);
      setShowSoundboard(false);
      setShowPollModal(false);
      setShowRoomInfo(false);
      setDmTargetId('');
      setRoomJoinedAt(0);
      setRoomElapsedSec(0);
      setSignalPingMs(null);
      setPeerPings({});
      if (notifyServer) {
        setPeerId(createFreshPeerId());
      }
    },
    [stopMicrophone]
  );

  // Unthrottled Web Worker timer + poll loop while in room (keeps working in background!)
  useEffect(() => {
    if (!inRoom || !roomCode) return undefined;
    let cancelled = false;

    const tick = async () => {
      if (cancelled) return;
      const st = stateRef.current;
      try {
        const t0 = performance.now();
        const res = await fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'poll',
            peerId: st.peerId,
            name: st.name,
            avatarEmoji: st.avatarEmoji,
            avatarTone: st.avatarTone,
            avatarPhoto: st.avatarPhoto,
            badge: st.badge,
            badgeLogo: st.badgeLogo,
            badgeColor: st.badgeColor,
            roomCode: st.roomCode,
            passcode: st.passcodeInput,
            muted: st.muted,
            deafened: st.deafened,
            hasMic: st.hasMic,
            speaking: st.speaking,
          }),
        });
        const data = await res.json();
        setSignalPingMs(Math.round(performance.now() - t0));
        if (cancelled) return;
        if (!res.ok || !data.ok) {
          if (data?.banned) {
            const kickedRoom = st.roomCode;
            cleanupRoom(false);
            setKickedState({ roomCode: kickedRoom, status: 'banned' });
          } else if (data?.kicked) {
            const kickedRoom = st.roomCode;
            cleanupRoom(false);
            setKickedState({ roomCode: kickedRoom, status: 'idle' });
          }
          return;
        }

        const nextPeers = Array.isArray(data.peers) ? data.peers : [];
        const prevIds = new Set(prevPeersRef.current.map((p) => p.peerId));
        const nextIds = new Set(nextPeers.map((p) => p.peerId));

        if (st.soundFx && prevPeersRef.current.length > 0) {
          if (nextPeers.some((p) => !prevIds.has(p.peerId))) playTone('join');
          else if (prevPeersRef.current.some((p) => !nextIds.has(p.peerId))) playTone('leave');
        }
        prevPeersRef.current = nextPeers;
        setPeers(nextPeers);
        setIsHost(Boolean(data.isHost));
        setHostPeerId(data.hostPeerId || '');
        setRoomLocked(Boolean(data.roomLocked));
        setHasPasscode(Boolean(data.hasPasscode));
        if (data.isHost) {
          setRoomPasscode(data.hostPasscode || '');
        } else {
          setRoomPasscode('');
        }
        setJoinRequests(Array.isArray(data.joinRequests) ? data.joinRequests : []);

        const spMap = {};
        nextPeers.forEach((p) => {
          spMap[p.peerId] = Boolean(p.speaking && !p.muted);
        });
        setRemoteSpeaking(spMap);

        Object.keys(pcsRef.current).forEach((id) => {
          if (!nextIds.has(id)) {
            try {
              pcsRef.current[id].close();
            } catch {
              // ignore
            }
            delete pcsRef.current[id];
            delete dcsRef.current[id];
            delete pendingIceRef.current[id];
            if (iceRestartTimersRef.current[id]) {
              clearTimeout(iceRestartTimersRef.current[id]);
              delete iceRestartTimersRef.current[id];
            }
            setPeerConnStates((prev) => {
              const copy = { ...prev };
              delete copy[id];
              return copy;
            });
            setRemoteStreams((prev) => {
              const copy = { ...prev };
              delete copy[id];
              return copy;
            });
            setRemoteExtraAudioStreams((prev) => {
              const copy = { ...prev };
              Object.keys(copy).forEach((k) => {
                if (k.startsWith(`${id}:`)) delete copy[k];
              });
              return copy;
            });
            setRemoteScreenStreams((prev) => {
              const copy = { ...prev };
              delete copy[id];
              return copy;
            });
          }
        });

        for (const p of nextPeers) {
          const existingPc = pcsRef.current[p.peerId];
          const isDead =
            existingPc &&
            (existingPc.signalingState === 'closed' ||
              ['failed', 'closed'].includes(existingPc.connectionState) ||
              ['failed', 'closed'].includes(existingPc.iceConnectionState));
          if (isDead) {
            try {
              existingPc.close();
            } catch {
              // ignore
            }
            delete pcsRef.current[p.peerId];
            delete dcsRef.current[p.peerId];
            delete pendingIceRef.current[p.peerId];
          }
          if (!pcsRef.current[p.peerId]) {
            const shouldInit = st.peerId < p.peerId;
            await ensurePeerConnection(p, shouldInit);
          }
        }

        const sigs = Array.isArray(data.signals) ? data.signals : [];
        for (const sig of sigs) {
          if (sig.signalType === 'kicked' || sig.signalType === 'admin-kick' || sig.type === 'admin-kick') {
            const kickedRoom = st.roomCode;
            const kickMsg = sig.reason || '';
            cleanupRoom(false);
            setKickedState({ roomCode: kickedRoom, status: 'idle', reason: kickMsg });
            if (kickMsg) setError(kickMsg);
            return;
          }
          if (sig.signalType === 'admin-announcement' || sig.type === 'admin-announcement') {
            appendChat({
              id: `sys-${sig.ts || Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              fromPeerId: 'system',
              author: 'Admin',
              text: String(sig.text || ''),
              ts: sig.ts || Date.now(),
              system: true,
            });
            continue;
          }
          if (sig.signalType === 'chat_msg' && (sig.payload?.text || sig.payload?.file)) {
            appendChat({
              id: sig.payload.id || `${sig.at}-${sig.fromPeerId}`,
              fromPeerId: sig.fromPeerId,
              author: sig.fromName || 'Misafir',
              text: sig.payload.text || '',
              file: sig.payload.file || null,
              isReaction: Boolean(sig.payload.isReaction),
              ts: sig.payload.ts || sig.at || Date.now(),
              self: false,
            });
            continue;
          }
          if (sig.signalType === 'room_event' && sig.payload) {
            const p = sig.payload;
            if (p.type === 'soundboard' && p.id) {
              if (!st.deafened) {
                playSoundboardEffect(p.id, p.dataUrl || '', (st.masterVolPct ?? 100) / 100);
              }
            } else if (p.type === 'poll' && p.poll) {
              appendChat({
                id: p.id || `poll-${sig.at}`,
                fromPeerId: sig.fromPeerId,
                author: p.author || sig.fromName || 'Misafir',
                text: '',
                poll: p.poll,
                ts: p.ts || sig.at || Date.now(),
                self: false,
              });
            } else if (p.type === 'poll_vote' && p.pollId) {
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.poll?.id !== p.pollId) return m;
                  const nextVotes = { ...(m.poll.votes || {}), [sig.fromPeerId]: p.optionIdx };
                  return { ...m, poll: { ...m.poll, votes: nextVotes } };
                })
              );
            } else if (p.type === 'dm' && p.text) {
              appendChat({
                id: p.id || `${sig.at}-${sig.fromPeerId}`,
                fromPeerId: sig.fromPeerId,
                author: p.author || sig.fromName || 'Misafir',
                text: String(p.text).slice(0, 500),
                dmFromName: p.author || sig.fromName || 'Misafir',
                isDm: true,
                ts: p.ts || sig.at || Date.now(),
                self: false,
              });
            }
            continue;
          }
          const fromId = sig.fromPeerId;
          if (!fromId) continue;
          if (sig.signalType === 'screen_state') {
            if (!sig.payload?.sharing) {
              setRemoteScreenStreams((prev) => {
                const copy = { ...prev };
                delete copy[fromId];
                return copy;
              });
            }
            continue;
          }
          if (sig.signalType === 'ice' && sig.payload) {
            const existingPc = pcsRef.current[fromId];
            if (existingPc && existingPc.remoteDescription) {
              existingPc.addIceCandidate(new RTCIceCandidate(sig.payload)).catch(() => {});
            } else {
              if (!pendingIceRef.current[fromId]) pendingIceRef.current[fromId] = [];
              pendingIceRef.current[fromId].push(sig.payload);
            }
            continue;
          }
          let pc = pcsRef.current[fromId];
          if (
            pc &&
            sig.signalType === 'offer' &&
            (pc.signalingState === 'closed' ||
              ['failed', 'closed', 'disconnected'].includes(pc.iceConnectionState))
          ) {
            try {
              pc.close();
            } catch {
              // ignore
            }
            delete pcsRef.current[fromId];
            delete dcsRef.current[fromId];
            pc = null;
          }
          if (!pc && sig.signalType === 'offer') {
            pc = await ensurePeerConnection({ peerId: fromId, name: sig.fromName || 'Misafir' }, false);
          }
          if (!pc) continue;
          if (sig.signalType === 'offer' && sig.payload) {
            const polite = st.peerId > fromId;
            if (pc.signalingState !== 'stable') {
              if (!polite) continue;
              await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
            }
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
            await flushPendingIce(fromId, pc);
            const answer = preferHighQualityOpusSdp(await pc.createAnswer());
            await pc.setLocalDescription(answer);
            sendSignal(fromId, 'answer', pc.localDescription);
          } else if (sig.signalType === 'answer' && sig.payload) {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
              await flushPendingIce(fromId, pc);
            }
          }
        }
      } catch {
        // ignore transient poll errors
      }
    };

    pollNowRef.current = tick;
    tick();

    // Use Web Worker interval when available so background tab stays active (850ms for snappy chat/signals)
    let worker = null;
    let fallbackId = null;
    try {
      const blob = new Blob(['setInterval(() => postMessage(1), 850);'], {
        type: 'application/javascript',
      });
      const url = URL.createObjectURL(blob);
      worker = new Worker(url);
      worker.onmessage = tick;
      worker._blobUrl = url;
    } catch {
      fallbackId = setInterval(tick, 850);
    }

    const onUnload = () => {
      const st = stateRef.current;
      if (st.roomCode) {
        navigator.sendBeacon?.(
          '/api/voice-signal',
          new Blob(
            [JSON.stringify({ action: 'leave', peerId: st.peerId, roomCode: st.roomCode })],
            { type: 'application/json' }
          )
        );
      }
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      cancelled = true;
      pollNowRef.current = null;
      if (worker) {
        worker.terminate();
        if (worker._blobUrl) URL.revokeObjectURL(worker._blobUrl);
      }
      if (fallbackId) clearInterval(fallbackId);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [inRoom, roomCode, ensurePeerConnection, flushPendingIce, sendSignal, cleanupRoom, appendChat]);

  // Auto-leave room & release mic when navigating away (e.g. ← Vitrin)
  useEffect(() => {
    return () => {
      cleanupRoom(true);
    };
  }, [cleanupRoom]);

  const handleJoinRoom = useCallback(
    async (targetCode) => {
      const cleanName = name.trim();
      if (!cleanName) {
        setError('Önce görünmesini istediğin adını yaz.');
        return;
      }
      const code = String(targetCode || roomInput || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      if (!/^[A-Z0-9]{4,12}$/.test(code)) {
        setError('4–12 karakterlik geçerli bir oda kodu gir.');
        return;
      }

      try {
        localStorage.setItem('kora-ses-name', cleanName);
      } catch {
        // ignore
      }

      setJoining(true);
      setError('');
      try {
        const res = await fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'join',
            peerId,
            name: cleanName,
            avatarEmoji,
            avatarTone,
            avatarPhoto: accountState.user?.avatar || '',
            badge: accountState.user?.badge || '',
            badgeLogo: accountState.user?.badgeLogo || '',
            badgeColor: accountState.user?.badgeColor || '',
            roomCode: code,
            passcode: passcodeInput,
            muted: true,
            deafened: false,
            hasMic: false,
            speaking: false,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          if (data?.banned) {
            setKickedState({ roomCode: code, status: 'banned' });
            return;
          }
          if (data?.kicked) {
            setKickedState({ roomCode: code, status: 'idle' });
            return;
          }
          if (data?.passcodeRequired) setShowPassInput(true);
          throw new Error(data?.error || 'Odaya girilemedi.');
        }
        setKickedState(null);
        setRoomInput(code);
        setRoomCode(code);
        setPeers(Array.isArray(data.peers) ? data.peers : []);
        prevPeersRef.current = Array.isArray(data.peers) ? data.peers : [];
        setIsHost(Boolean(data.isHost));
        setHostPeerId(data.hostPeerId || '');
        setRoomLocked(Boolean(data.roomLocked));
        setHasPasscode(Boolean(data.hasPasscode));
        if (data.isHost) {
          setRoomPasscode(data.hostPasscode || '');
        } else {
          setRoomPasscode('');
        }
        setJoinRequests(Array.isArray(data.joinRequests) ? data.joinRequests : []);
        setRoomJoinedAt(Date.now());
        setRoomElapsedSec(0);
        setRecentRooms((prev) => {
          const next = [{ code, ts: Date.now() }, ...prev.filter((r) => r.code !== code)].slice(0, 4);
          try {
            localStorage.setItem('kora-ses-recent-rooms', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        setInRoom(true);
        if (soundFx) playTone('join');
      } catch (err) {
        setError(err?.message || 'Bağlantı hatası.');
      } finally {
        setJoining(false);
      }
    },
    [name, avatarEmoji, avatarTone, accountState.user?.avatar, roomInput, peerId, passcodeInput, soundFx]
  );

  useEffect(() => {
    try {
      localStorage.setItem('kora-ses-profile', JSON.stringify({ emoji: avatarEmoji, tone: avatarTone }));
    } catch {
      // ignore
    }
  }, [avatarEmoji, avatarTone]);

  // Load saved account session, prefill name, & heartbeat presence + friend invites
  useEffect(() => {
    if (!getAccountToken()) return;
    accountGetMe().then((res) => {
      if (res.ok && res.user) {
        setAccountState({
          user: res.user,
          friends: res.friends || [],
          requests: res.requests || [],
          invites: res.invites || [],
          dmUnread: res.dmUnread || null,
        });
        setName((prev) => (prev.trim() ? prev : res.user.username));
      }
    });
  }, []);

  const hasAccountUser = Boolean(accountState.user);
  useEffect(() => {
    if (!hasAccountUser) return undefined;
    const ping = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      accountPost('presence', { tool: 'Kora Ses', roomCode: inRoom ? roomCode : '' }).then((res) => {
        if (res.ok) {
          const invs = Array.isArray(res.invites) ? res.invites : [];
          const approved = invs.find((i) => i.kind === 'join_approved' && i.roomCode);
          if (approved) {
            accountPost('dismiss_invite', { inviteId: approved.id }).then(() => {
              if (!inRoom) {
                handleJoinRoom(approved.roomCode);
              }
            });
            return;
          }
          setAccountState((prev) => ({
            user: res.user || prev.user,
            friends: res.friends || prev.friends,
            requests: res.requests || prev.requests,
            invites: invs,
            dmUnread: res.dmUnread || null,
          }));
        }
      });
    };
    ping();
    const id = window.setInterval(ping, 2000);
    return () => window.clearInterval(id);
  }, [hasAccountUser, inRoom, roomCode, handleJoinRoom]);

  // Auto-join ?room=XXXXXX when arriving from a friend invite link
  useEffect(() => {
    if (autoJoinedParamRef.current || inRoom || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paramRoom = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (paramRoom.length >= 4 && paramRoom.length <= 12) {
      autoJoinedParamRef.current = true;
      setRoomInput(paramRoom);
      handleJoinRoom(paramRoom);
    }
  }, [inRoom, handleJoinRoom]);

  // Update room duration & WebRTC P2P ping stats ONLY while user has the Room Info popover open
  useEffect(() => {
    if (!inRoom || !showRoomInfo || !roomJoinedAt) return undefined;
    const updateStats = async () => {
      setRoomElapsedSec(Math.floor((Date.now() - roomJoinedAt) / 1000));
      const nextPings = {};
      await Promise.all(
        Object.entries(pcsRef.current).map(async ([rpId, pc]) => {
          try {
            const stats = await pc.getStats();
            stats.forEach((rep) => {
              if (rep.type === 'candidate-pair' && rep.state === 'succeeded' && typeof rep.currentRoundTripTime === 'number') {
                nextPings[rpId] = Math.round(rep.currentRoundTripTime * 1000);
              }
            });
          } catch {
            // ignore
          }
        })
      );
      setPeerPings(nextPings);
    };
    updateStats();
    const id = setInterval(updateStats, 1000);
    return () => clearInterval(id);
  }, [inRoom, showRoomInfo, roomJoinedAt]);

  // Poll rejoin status when kicked user is waiting for Host decision
  useEffect(() => {
    if (!kickedState || kickedState.status !== 'pending' || !kickedState.roomCode) return undefined;
    let cancelled = false;
    const check = async () => {
      if (cancelled) return;
      try {
        const res = await fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'check_rejoin',
            peerId,
            roomCode: kickedState.roomCode,
          }),
        });
        const data = await res.json();
        if (cancelled || !data.ok) return;
        if (data.status === 'approved') {
          setKickedState(null);
          handleJoinRoom(kickedState.roomCode);
        } else if (data.status !== 'pending') {
          setKickedState((prev) => (prev ? { ...prev, status: data.status } : null));
        }
      } catch {
        // ignore
      }
    };
    const id = setInterval(check, 2000);
    return () => {
      cancelled = true;
      pollNowRef.current = null;
      clearInterval(id);
    };
  }, [kickedState, peerId, handleJoinRoom]);

  const handleRequestRejoin = async () => {
    if (!kickedState?.roomCode) return;
    try {
      const res = await fetch('/api/voice-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_rejoin',
          peerId,
          roomCode: kickedState.roomCode,
          name: name.trim() || 'Misafir',
        }),
      });
      const data = await res.json();
      if (data?.banned) {
        setKickedState((prev) => (prev ? { ...prev, status: 'banned' } : null));
        return;
      }
      if (res.ok && data.ok) {
        setKickedState((prev) => (prev ? { ...prev, status: 'pending' } : null));
      } else {
        setError(data?.error || 'İstek gönderilemedi.');
      }
    } catch {
      setError('İstek gönderilemedi.');
    }
  };

  const handleResolveRejoin = async (targetPeerId, decision) => {
    if (!isHost) return;
    try {
      const res = await fetch('/api/voice-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'resolve_rejoin',
          peerId,
          roomCode,
          targetPeerId,
          decision,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setJoinRequests(Array.isArray(data.joinRequests) ? data.joinRequests : []);
      }
    } catch {
      // ignore
    }
  };

  const broadcastRoomEvent = useCallback(
    (payload, targetPeerId = '') => {
      const pkt = JSON.stringify(payload);
      if (targetPeerId) {
        const dc = dcsRef.current[targetPeerId];
        if (dc?.readyState === 'open') {
          try {
            dc.send(pkt);
            return;
          } catch {
            // fallback to signaling
          }
        }
        sendSignal(targetPeerId, 'room_event', payload);
        return;
      }
      peers.forEach((p) => {
        const dc = dcsRef.current[p.peerId];
        if (dc?.readyState === 'open') {
          try {
            dc.send(pkt);
            return;
          } catch {
            // fallback
          }
        }
        sendSignal(p.peerId, 'room_event', payload);
      });
    },
    [peers, sendSignal]
  );

  const triggerSoundboard = useCallback(
    (id, customDataUrl = '') => {
      if (!deafened) {
        playSoundboardEffect(id, customDataUrl, masterVolPct / 100);
      }
      if (customDataUrl && customDataUrl.length > 14000) {
        const openDcs = Object.values(dcsRef.current).filter((dc) => dc?.readyState === 'open');
        const CHUNK = 16000;
        const total = Math.ceil(customDataUrl.length / CHUNK);
        const transferId = `snd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (openDcs.length > 0) {
          for (let i = 0; i < total; i += 1) {
            const pkt = JSON.stringify({
              type: 'sound_chunk',
              id: transferId,
              soundId: id,
              idx: i,
              total,
              data: customDataUrl.slice(i * CHUNK, (i + 1) * CHUNK),
            });
            openDcs.forEach((dc) => {
              try {
                dc.send(pkt);
              } catch {
                // ignore
              }
            });
          }
          return;
        }
      }
      broadcastRoomEvent({ type: 'soundboard', id, dataUrl: customDataUrl });
    },
    [deafened, masterVolPct, broadcastRoomEvent]
  );

  const handleCustomSoundUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 350 * 1024) {
      setError('Özel ses efekti en fazla 350 KB olabilir.');
      return;
    }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const item = {
        id: `custom-${Date.now()}`,
        label: file.name.replace(/\.[^.]+$/, '').slice(0, 14) || 'Ses',
        dataUrl,
      };
      setCustomSounds((prev) => {
        const next = [item, ...prev].slice(0, 6);
        try {
          localStorage.setItem('kora-ses-sounds', JSON.stringify(next));
        } catch {
          // ignore quota
        }
        return next;
      });
    } catch {
      setError('Ses dosyası yüklenemedi.');
    }
  };

  const handleRemoveCustomSound = (id) => {
    setCustomSounds((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem('kora-ses-sounds', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // --- Synchronized BitChord-style Room Music Player ---
  const broadcastMusicSync = useCallback(
    (nextTrack, nextQueue, nextPlaying, nextPos) => {
      const now = Date.now();
      const ownerName = stateRef.current.name || 'Misafir';
      const ownerPeer = stateRef.current.peerId || peerId;
      musicAnchorRef.current = { position: nextPos, updatedAt: now };
      musicSyncRef.current = {
        track: nextTrack,
        queue: nextQueue,
        playing: nextPlaying,
        position: nextPos,
        updatedAt: now,
        ownerPeerId: ownerPeer,
        ownerName,
      };
      setMusicTrack(nextTrack);
      setMusicQueue(nextQueue);
      setMusicPlaying(nextPlaying);
      setMusicPosition(nextPos);
      setMusicDuration(Number(nextTrack?.durationSec) || 0);
      setMusicUpdatedAt(now);
      setMusicOwnerPeerId(ownerPeer);
      setMusicOwnerName(ownerName);
      broadcastRoomEvent({
        type: 'music_sync',
        track: nextTrack,
        queue: nextQueue,
        playing: nextPlaying,
        position: nextPos,
        updatedAt: now,
        ownerPeerId: ownerPeer,
        ownerName,
      });
    },
    [broadcastRoomEvent, peerId]
  );

  const playMusicTrack = useCallback(
    (track, queueOverride = null, pushHistory = true) => {
      const prevTrack = musicSyncRef.current.track;
      if (pushHistory && prevTrack && track && prevTrack.id !== track.id) {
        musicHistoryRef.current = [...musicHistoryRef.current.filter((t) => t.id !== prevTrack.id), prevTrack].slice(-20);
      }
      const nextQueue = Array.isArray(queueOverride) ? queueOverride : musicSyncRef.current.queue || [];
      setMusicError('');
      broadcastMusicSync(track, nextQueue, Boolean(track), 0);
    },
    [broadcastMusicSync]
  );

  const enqueueMusicTrack = useCallback(
    (track) => {
      setMusicError('');
      if (!musicSyncRef.current.track) {
        playMusicTrack(track, []);
        return;
      }
      const nextQueue = [...(musicSyncRef.current.queue || []), track].slice(0, 25);
      broadcastMusicSync(
        musicSyncRef.current.track,
        nextQueue,
        musicSyncRef.current.playing,
        musicSyncRef.current.position
      );
    },
    [broadcastMusicSync, playMusicTrack]
  );

  const playNextInQueue = useCallback(async () => {
    const cur = musicSyncRef.current;
    const q = cur.queue || [];
    if (q.length > 0) {
      const pickIdx = musicShuffle ? Math.floor(Math.random() * q.length) : 0;
      const next = q[pickIdx];
      const rest = q.filter((_, idx) => idx !== pickIdx);
      playMusicTrack(next, rest);
      return;
    }

    if ((musicAutoContinue || musicShuffle) && cur.track && (cur.track.source === 'audius' || cur.track.source === 'youtube')) {
      const srcType = cur.track.source === 'youtube' ? 'youtube' : 'audius';
      const seedId = srcType === 'youtube' ? cur.track.videoId || '' : cur.track.id || '';
      const querySeed = (cur.track.artist && cur.track.artist !== 'YouTube' && cur.track.artist !== 'Audius')
        ? `${cur.track.artist} ${cur.track.title.split('-')[0] || ''}`.trim()
        : cur.track.title;
      try {
        const res = await fetch(
          `/api/music-search?source=${srcType}&mix=1&seed=${encodeURIComponent(seedId)}&q=${encodeURIComponent(querySeed.slice(0, 80))}`
        );
        const data = await res.json();
        const pool = Array.isArray(data?.[srcType]) ? data[srcType] : [];
        const playedIds = new Set([
          cur.track.id,
          cur.track.videoId ? `yt:${cur.track.videoId}` : '',
          ...musicHistoryRef.current.flatMap((t) => [t.id, t.videoId ? `yt:${t.videoId}` : '']),
        ]);
        const candidates = pool.filter((item) => {
          const itemVid = item.videoId ? `yt:${item.videoId}` : '';
          return !playedIds.has(item.id) && (!itemVid || !playedIds.has(itemVid));
        });
        if (candidates.length > 0) {
          const curArtist = String(cur.track.artist || '').toLowerCase();
          const diffArtist = candidates.filter(
            (item) => String(item.artist || '').toLowerCase() !== curArtist
          );
          const pickPool = diffArtist.length > 0 ? diffArtist : candidates;
          const pick = musicShuffle
            ? pickPool[Math.floor(Math.random() * pickPool.length)]
            : pickPool[0];
          playMusicTrack(pick, []);
          return;
        }
      } catch {
        // fallback to stop if search fails
      }
    }

    broadcastMusicSync(null, [], false, 0);
  }, [broadcastMusicSync, playMusicTrack, musicShuffle, musicAutoContinue]);

  const playPrevTrack = useCallback(() => {
    const cur = musicSyncRef.current;
    if (!cur.track) return;
    let currentPos = cur.position || 0;
    if (cur.track.source !== 'youtube' && musicAudioRef.current) {
      currentPos = Number(musicAudioRef.current.currentTime) || currentPos;
    } else if (cur.playing && musicAnchorRef.current.updatedAt) {
      currentPos = (musicAnchorRef.current.position || 0) + (Date.now() - musicAnchorRef.current.updatedAt) / 1000;
    }
    if (currentPos > 4 || musicHistoryRef.current.length === 0) {
      if (cur.track.source !== 'youtube' && musicAudioRef.current) {
        musicAudioRef.current.currentTime = 0;
      } else if (cur.track.source === 'youtube' && ytIframeRef.current?.contentWindow) {
        ytIframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [0, true] }),
          '*'
        );
      }
      broadcastMusicSync(cur.track, cur.queue || [], cur.playing, 0);
      return;
    }
    const prev = musicHistoryRef.current[musicHistoryRef.current.length - 1];
    musicHistoryRef.current = musicHistoryRef.current.slice(0, -1);
    const nextQueue = cur.track ? [cur.track, ...(cur.queue || [])].slice(0, 25) : cur.queue || [];
    playMusicTrack(prev, nextQueue, false);
  }, [broadcastMusicSync, playMusicTrack]);

  const toggleMusicPlayPause = useCallback(() => {
    const cur = musicSyncRef.current;
    if (!cur.track) return;
    let pos = cur.position || 0;
    if (cur.track.source !== 'youtube' && musicAudioRef.current) {
      pos = Number(musicAudioRef.current.currentTime) || pos;
    } else if (cur.playing && cur.updatedAt) {
      pos = pos + (Date.now() - cur.updatedAt) / 1000;
    }
    broadcastMusicSync(cur.track, cur.queue || [], !cur.playing, Math.max(0, pos));
  }, [broadcastMusicSync]);

  const seekMusicTo = useCallback(
    (sec) => {
      const cur = musicSyncRef.current;
      if (!cur.track) return;
      const clamped = Math.max(0, Number(sec) || 0);
      if (cur.track.source !== 'youtube' && musicAudioRef.current) {
        musicAudioRef.current.currentTime = clamped;
      } else if (cur.track.source === 'youtube' && ytIframeRef.current?.contentWindow) {
        ytIframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: 'command', func: 'seekTo', args: [clamped, true] }),
          '*'
        );
      }
      broadcastMusicSync(cur.track, cur.queue || [], cur.playing, clamped);
    },
    [broadcastMusicSync]
  );

  const removeFromMusicQueue = useCallback(
    (idx) => {
      const cur = musicSyncRef.current;
      const nextQueue = (cur.queue || []).filter((_, i) => i !== idx);
      broadcastMusicSync(cur.track, nextQueue, cur.playing, cur.position || 0);
    },
    [broadcastMusicSync]
  );

  const handleSearchMusic = useCallback(async (rawQuery) => {
    const q = String(rawQuery || '').trim();
    if (q.length < 2) {
      setMusicError('Aramak için en az 2 karakter yaz.');
      return;
    }
    setMusicSearching(true);
    setMusicError('');
    try {
      const res = await fetch(`/api/music-search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setMusicError(data?.error || 'Müzik araması başarısız oldu.');
        return;
      }
      const audiusList = Array.isArray(data.audius) ? data.audius : [];
      const youtubeList = Array.isArray(data.youtube) ? data.youtube : [];
      setMusicSearchResults({
        audius: audiusList,
        youtube: youtubeList,
      });
      if (audiusList.length === 0 && youtubeList.length > 0) {
        setMusicSearchTab('youtube');
      } else if (youtubeList.length === 0 && audiusList.length === 0) {
        setMusicError('Bu arama için Audius veya YouTube sonucu bulunamadı.');
      }
    } catch {
      setMusicError('Müzik arama servisine ulaşılamadı.');
    } finally {
      setMusicSearching(false);
    }
  }, []);

  const handleMusicSubmit = useCallback(
    async (e) => {
      e?.preventDefault();
      const raw = musicQuery.trim();
      if (!raw) return;
      setMusicError('');

      const ytId = parseYouTubeId(raw);
      if (ytId) {
        const track = {
          id: `yt:${ytId}:${Date.now()}`,
          source: 'youtube',
          videoId: ytId,
          title: 'YouTube Parçası',
          artist: 'YouTube',
          durationSec: 0,
          thumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        };
        setMusicQuery('');
        if (musicSyncRef.current.track) enqueueMusicTrack(track);
        else playMusicTrack(track, []);
        return;
      }

      if (/^https?:\/\//i.test(raw)) {
        const cleanTitle = raw.split('/').pop()?.split('?')[0] || 'Ses Akışı';
        const track = {
          id: `url:${Date.now()}`,
          source: 'url',
          streamUrl: raw,
          title: decodeURIComponent(cleanTitle).slice(0, 48),
          artist: 'Doğrudan Ses / Radyo',
          durationSec: 0,
          thumbnail: '',
        };
        setMusicQuery('');
        if (musicSyncRef.current.track) enqueueMusicTrack(track);
        else playMusicTrack(track, []);
        return;
      }

      await handleSearchMusic(raw);
    },
    [musicQuery, enqueueMusicTrack, playMusicTrack, handleSearchMusic]
  );

  const handleMusicFileUpload = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 12 * 1024 * 1024) {
        setMusicError('Cihazdan yüklenen müzik en fazla 12 MB olabilir.');
        return;
      }
      setMusicError('');
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const fileId = `mf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const blobUrl = URL.createObjectURL(file);
        const entry = {
          name: file.name,
          mime: file.type || 'audio/mpeg',
          dataUrl,
          blobUrl,
        };
        musicLocalFilesRef.current[fileId] = entry;

        const CHUNK = 16000;
        const total = Math.ceil(dataUrl.length / CHUNK);
        for (let idx = 0; idx < total; idx += 1) {
          broadcastRoomEvent({
            type: 'music_file_chunk',
            fileId,
            name: entry.name,
            mime: entry.mime,
            idx,
            total,
            data: dataUrl.slice(idx * CHUNK, (idx + 1) * CHUNK),
          });
        }

        const track = {
          id: `local:${fileId}`,
          source: 'local',
          fileId,
          title: file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Yerel Müzik',
          artist: `${stateRef.current.name || 'Misafir'} (Cihazdan)`,
          durationSec: 0,
          thumbnail: '',
        };
        if (musicSyncRef.current.track) enqueueMusicTrack(track);
        else playMusicTrack(track, []);
      } catch {
        setMusicError('Müzik dosyası okunamadı.');
      }
    },
    [broadcastRoomEvent, enqueueMusicTrack, playMusicTrack]
  );

  const stopTabAudioBroadcast = useCallback(() => {
    const stream = musicTabStreamRef.current;
    if (stream) {
      const tracks = stream.getTracks();
      Object.values(pcsRef.current).forEach((pc) => {
        pc.getSenders().forEach((sender) => {
          if (sender.track && tracks.includes(sender.track)) {
            try {
              pc.removeTrack(sender);
            } catch {
              // ignore
            }
          }
        });
      });
      if (musicMixNodeRef.current?.streamId === stream.id) {
        try {
          musicMixNodeRef.current.src.disconnect();
          musicMixNodeRef.current.gain.disconnect();
        } catch {
          // ignore
        }
        musicMixNodeRef.current = null;
      }
      tracks.forEach((t) => t.stop());
      musicTabStreamRef.current = null;
    }
    setMusicTabBroadcasting(false);
    syncMicTrackRef.current?.();
  }, []);

  const toggleTabAudioBroadcast = useCallback(async () => {
    if (musicTabBroadcasting) {
      stopTabAudioBroadcast();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setMusicError('Bu tarayıcı sekme sesi yayınlamayı desteklemiyor (PC Chrome/Edge gerekir).');
      return;
    }
    setMusicError('');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
          sampleRate: 48000,
        },
      });
      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((t) => t.stop());
        setMusicError('Sekme sesi seçilmedi! Paylaşım penceresinde "Sekme sesini de paylaş" kutucuğunu işaretleyin.');
        return;
      }
      musicTabStreamRef.current = stream;
      setMusicTabBroadcasting(true);
      audioTracks[0].onended = () => {
        stopTabAudioBroadcast();
      };
      if (audioCtxRef.current && micDestRef.current) {
        try {
          if (audioCtxRef.current.state === 'suspended') {
            audioCtxRef.current.resume().catch(() => {});
          }
          if (musicMixNodeRef.current) {
            try {
              musicMixNodeRef.current.src.disconnect();
              musicMixNodeRef.current.gain.disconnect();
            } catch {
              // ignore
            }
          }
          const srcNode = audioCtxRef.current.createMediaStreamSource(stream);
          const mixGain = audioCtxRef.current.createGain();
          mixGain.gain.value = 0.85;
          srcNode.connect(mixGain);
          mixGain.connect(micDestRef.current);
          musicMixNodeRef.current = { src: srcNode, gain: mixGain, streamId: stream.id };
          syncMicTrackRef.current?.();
          return;
        } catch {
          // fallback to separate sender
        }
      }
      Object.values(pcsRef.current).forEach((pc) => {
        audioTracks.forEach((tr) => {
          const sender = pc.addTrack(tr, stream);
          pc._koraMusicSender = sender;
          try {
            const params = sender.getParameters();
            if (!params.encodings) params.encodings = [{}];
            params.encodings[0].maxBitrate = 128000;
            sender.setParameters(params).catch(() => {});
          } catch {
            // ignore
          }
        });
      });
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
        setMusicError('Sekme sesi yayını başlatılamadı.');
      }
    }
  }, [musicTabBroadcasting, stopTabAudioBroadcast]);

  const toggleListenOnlyMode = useCallback(async () => {
    if (listenOnlyMode) {
      setListenOnlyMode(false);
      setMuted(false);
      await enableMicrophone(selectedDeviceId);
      return;
    }
    stopMicrophone();
    const tabTracks = musicTabStreamRef.current?.getAudioTracks() || [];
    const screenTracks = localScreenStreamRef.current?.getAudioTracks() || [];
    Object.values(pcsRef.current).forEach((pc) => {
      const micSender =
        pc._koraMicSender ||
        pc.getSenders().find(
          (s) =>
            s.track?.kind === 'audio' &&
            !tabTracks.includes(s.track) &&
            !screenTracks.includes(s.track)
        );
      if (micSender) {
        micSender.replaceTrack(null).catch(() => {});
      }
    });
    setListenOnlyMode(true);
    setMuted(true);
  }, [listenOnlyMode, enableMicrophone, selectedDeviceId, stopMicrophone]);

  // Ensure mic AudioContext and sender stay alive when music starts/switches
  useEffect(() => {
    if (!inRoom) return undefined;
    const t = window.setTimeout(() => {
      if (audioCtxRef.current?.state === 'suspended' && !stateRef.current?.muted) {
        audioCtxRef.current.resume().catch(() => {});
      }
      syncMicTrackRef.current?.();
    }, 300);
    return () => window.clearTimeout(t);
  }, [inRoom, musicPlaying, musicTrack?.id, musicTabBroadcasting]);

  // Keep musicSyncRef aligned with state
  useEffect(() => {
    musicSyncRef.current = {
      track: musicTrack,
      queue: musicQueue,
      playing: musicPlaying,
      position: musicPosition,
      updatedAt: musicUpdatedAt,
      ownerPeerId: musicOwnerPeerId,
      ownerName: musicOwnerName,
    };
  }, [musicTrack, musicQueue, musicPlaying, musicPosition, musicUpdatedAt, musicOwnerPeerId, musicOwnerName]);

  // Persist music volume
  useEffect(() => {
    try {
      localStorage.setItem('kora-ses-music-vol', String(musicVolumePct));
    } catch {
      // ignore
    }
  }, [musicVolumePct]);

  // Apply volume & playback sync to <audio> element (never depend on musicPosition to avoid 250ms seek loops)
  useEffect(() => {
    const audio = musicAudioRef.current;
    if (!audio || !musicTrack || musicTrack.source === 'youtube') return;

    let desiredSrc = '';
    if (musicTrack.source === 'local' && musicTrack.fileId) {
      desiredSrc = musicLocalFilesRef.current[musicTrack.fileId]?.blobUrl || '';
    } else if (musicTrack.streamUrl) {
      desiredSrc = musicTrack.streamUrl;
    }
    if (!desiredSrc) return;

    const trackChanged = audio.dataset.trackId !== musicTrack.id || audio.src !== desiredSrc;
    if (trackChanged) {
      audio.dataset.trackId = musicTrack.id;
      audio.src = desiredSrc;
      audio.load();
    }

    const localVol = deafened || musicMuted ? 0 : Math.max(0, Math.min(1, musicVolumePct / 100));
    const isHostWebRtcAudio =
      (musicTrack.source === 'audius' || musicTrack.source === 'local') && musicOwnerPeerId === peerId;

    if (isHostWebRtcAudio) {
      try {
        if (!musicWebAudioRef.current) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx({ latencyHint: 'playback' });
            const dest = ctx.createMediaStreamDestination();
            const localGain = ctx.createGain();
            localGain.gain.value = localVol;
            localGain.connect(ctx.destination);
            ctx.onstatechange = () => {
              if (ctx.state === 'suspended' && musicSyncRef.current?.playing) {
                ctx.resume().catch(() => {});
              }
            };
            musicWebAudioRef.current = { ctx, dest, localGain };
          }
        }
        const mwa = musicWebAudioRef.current;
        if (mwa) {
          if (mwa.ctx.state === 'suspended' && musicPlaying) {
            mwa.ctx.resume().catch(() => {});
          }
          mwa.localGain.gain.value = localVol;
          if (!audio.dataset.webAudioWired) {
            const srcNode = mwa.ctx.createMediaElementSource(audio);
            srcNode.connect(mwa.dest);
            srcNode.connect(mwa.localGain);
            audio.dataset.webAudioWired = '1';
          }
          audio.volume = 1;
          const outTrack = mwa.dest.stream.getAudioTracks()[0];
          if (outTrack) {
            // Prefer mixing into Host's already-unlocked WebRTC voice destination so mobile background peers hear it identically to voice
            if (audioCtxRef.current && micDestRef.current) {
              try {
                if (audioCtxRef.current.state === 'suspended') {
                  audioCtxRef.current.resume().catch(() => {});
                }
                if (musicMixNodeRef.current?.streamId !== mwa.dest.stream.id) {
                  if (musicMixNodeRef.current) {
                    try {
                      musicMixNodeRef.current.src.disconnect();
                      musicMixNodeRef.current.gain.disconnect();
                    } catch {
                      // ignore
                    }
                  }
                  const mixSrc = audioCtxRef.current.createMediaStreamSource(mwa.dest.stream);
                  const mixGain = audioCtxRef.current.createGain();
                  mixGain.gain.value = 0.85;
                  mixSrc.connect(mixGain);
                  mixGain.connect(micDestRef.current);
                  musicMixNodeRef.current = { src: mixSrc, gain: mixGain, streamId: mwa.dest.stream.id };
                }
                syncMicTrackRef.current?.();
              } catch {
                // fallback below
              }
            } else {
              Object.values(pcsRef.current).forEach((pc) => {
                if (pc._koraMusicSender) {
                  if (pc._koraMusicSender.track !== outTrack) {
                    pc._koraMusicSender.replaceTrack(outTrack).catch(() => {});
                  }
                } else {
                  const sender = pc.addTrack(outTrack, mwa.dest.stream);
                  pc._koraMusicSender = sender;
                  try {
                    const params = sender.getParameters();
                    if (!params.encodings) params.encodings = [{}];
                    params.encodings[0].maxBitrate = 128000;
                    sender.setParameters(params).catch(() => {});
                  } catch {
                    // ignore
                  }
                }
              });
            }
          }
        }
      } catch {
        audio.volume = localVol;
      }
    } else {
      audio.volume = localVol;
    }

    const anchor = musicAnchorRef.current;
    const elapsed = musicPlaying && anchor.updatedAt ? Math.max(0, (Date.now() - anchor.updatedAt) / 1000) : 0;
    const expectedPos = Math.max(0, (anchor.position || 0) + elapsed);
    if (Number.isFinite(audio.currentTime) && Math.abs(audio.currentTime - expectedPos) > 1.8) {
      try {
        audio.currentTime = expectedPos;
      } catch {
        // ignore seek before metadata
      }
    }

    if (musicPlaying) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [musicTrack, musicPlaying, musicUpdatedAt, musicVolumePct, musicMuted, deafened, musicOwnerPeerId, peerId]);

  // Mute/clear Host WebRTC music sender when stopped or switched to YouTube
  useEffect(() => {
    const activeHostStream =
      musicTrack && (musicTrack.source === 'audius' || musicTrack.source === 'local') && musicOwnerPeerId === peerId;
    if (!activeHostStream && !musicTabBroadcasting) {
      if (musicMixNodeRef.current) {
        try {
          musicMixNodeRef.current.src.disconnect();
          musicMixNodeRef.current.gain.disconnect();
        } catch {
          // ignore
        }
        musicMixNodeRef.current = null;
      }
      Object.values(pcsRef.current).forEach((pc) => {
        if (pc._koraMusicSender?.track) {
          pc._koraMusicSender.replaceTrack(null).catch(() => {});
        }
      });
    }
  }, [musicTrack, musicOwnerPeerId, peerId, musicTabBroadcasting]);

  // Keep a stable initial videoId for the YouTube iframe so subsequent skips use loadVideoById without reloading in background
  useEffect(() => {
    if (musicTrack?.source === 'youtube' && musicTrack.videoId) {
      setYtMountVideoId((prev) => prev || musicTrack.videoId);
      if (typeof document !== 'undefined' && document.hidden) {
        ytLastHiddenChangeRef.current = true;
      }
    } else {
      setYtMountVideoId('');
      ytReadyRef.current = false;
      ytLoadedVideoIdRef.current = '';
    }
  }, [musicTrack?.videoId, musicTrack?.source]);

  // Helper to send commands safely to YouTube IFrame
  const syncYouTubeIframe = useCallback(() => {
    const win = ytIframeRef.current?.contentWindow;
    const cur = musicSyncRef.current;
    if (!win || !ytReadyRef.current || !cur.track || cur.track.source !== 'youtube') return;
    const vol = stateRef.current.deafened || musicMuted ? 0 : musicVolumePct;
    win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), '*');
    const anchor = musicAnchorRef.current;
    const elapsed = cur.playing && anchor.updatedAt ? Math.max(0, (Date.now() - anchor.updatedAt) / 1000) : 0;
    const targetSec = Math.max(0, (anchor.position || 0) + elapsed);
    if (cur.track.videoId && ytLoadedVideoIdRef.current !== cur.track.videoId) {
      ytLoadedVideoIdRef.current = cur.track.videoId;
      win.postMessage(
        JSON.stringify({ event: 'command', func: 'loadVideoById', args: [cur.track.videoId, targetSec] }),
        '*'
      );
    } else {
      win.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [targetSec, true] }), '*');
    }
    win.postMessage(
      JSON.stringify({ event: 'command', func: cur.playing ? 'playVideo' : 'pauseVideo', args: [] }),
      '*'
    );
  }, [musicMuted, musicVolumePct]);

  // Sync YouTube IFrame commands & tick position
  useEffect(() => {
    if (!musicTrack || musicTrack.source !== 'youtube') return undefined;
    syncYouTubeIframe();
    if (!musicPlaying) return undefined;
    const id = window.setInterval(() => {
      setMusicPosition((p) => p + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [musicTrack, musicPlaying, musicUpdatedAt, musicVolumePct, musicMuted, deafened, syncYouTubeIframe]);

  // Retry background-throttled music playback & request latest track state when tab returns to foreground
  useEffect(() => {
    musicWakeSyncRef.current = () => {
      broadcastRoomEvent({ type: 'music_sync_request' });
      const cur = musicSyncRef.current;
      if (!cur?.track) return;
      const anchor = musicAnchorRef.current;
      const elapsed = cur.playing && anchor.updatedAt ? Math.max(0, (Date.now() - anchor.updatedAt) / 1000) : 0;
      const expectedPos = Math.max(0, (anchor.position || 0) + elapsed);
      if (cur.track.source === 'youtube') {
        const win = ytIframeRef.current?.contentWindow;
        if (win) {
          win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
          const vol = stateRef.current.deafened || musicMuted ? 0 : musicVolumePct;
          const sendYtWake = () => {
            if (ytLastHiddenChangeRef.current && cur.track.videoId) {
              win.postMessage(
                JSON.stringify({ event: 'command', func: 'loadVideoById', args: [cur.track.videoId, expectedPos] }),
                '*'
              );
            } else {
              win.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [expectedPos, true] }), '*');
            }
            win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), '*');
            win.postMessage(
              JSON.stringify({ event: 'command', func: cur.playing ? 'playVideo' : 'pauseVideo', args: [] }),
              '*'
            );
          };
          sendYtWake();
          window.setTimeout(sendYtWake, 250);
          window.setTimeout(() => {
            sendYtWake();
            ytLastHiddenChangeRef.current = false;
          }, 700);
        }
      } else if (musicAudioRef.current) {
        const audio = musicAudioRef.current;
        if (Math.abs((audio.currentTime || 0) - expectedPos) > 1.8) {
          try {
            audio.currentTime = expectedPos;
          } catch {
            // ignore
          }
        }
        if (cur.playing) {
          audio.play().catch(() => {});
        }
      }
    };
  }, [broadcastRoomEvent]);

  // Keepalive watchdog so mobile Chrome backgrounding doesn't pause active room music
  useEffect(() => {
    if (!inRoom || !musicPlaying || !musicTrack) return undefined;
    const ensurePlaying = () => {
      const cur = musicSyncRef.current;
      if (!cur?.playing || !cur.track) return;
      if (cur.track.source === 'youtube') {
        if (typeof document !== 'undefined' && document.hidden) {
          const win = ytIframeRef.current?.contentWindow;
          if (win) {
            const vol = stateRef.current.deafened || musicMuted ? 0 : musicVolumePct;
            win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
            win.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [vol] }), '*');
            win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
          }
        }
      } else if (musicAudioRef.current && musicAudioRef.current.paused) {
        musicAudioRef.current.play().catch(() => {});
      }
    };
    const onVisHidden = () => {
      if (document.hidden) {
        window.setTimeout(ensurePlaying, 120);
        window.setTimeout(ensurePlaying, 450);
      }
    };
    document.addEventListener('visibilitychange', onVisHidden);
    const id = window.setInterval(ensurePlaying, 1500);
    return () => {
      document.removeEventListener('visibilitychange', onVisHidden);
      window.clearInterval(id);
    };
  }, [inRoom, musicPlaying, musicTrack]);

  // Listen to YouTube IFrame infoDelivery events for accurate time/duration/ended state
  useEffect(() => {
    if (!musicTrack || musicTrack.source !== 'youtube') return undefined;
    const onMsg = (ev) => {
      if (!String(ev.origin || '').includes('youtube')) return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (data?.event === 'infoDelivery' && data.info) {
          if (typeof data.info.duration === 'number' && data.info.duration > 0) {
            setMusicDuration(data.info.duration);
          }
          if (typeof data.info.currentTime === 'number' && Number.isFinite(data.info.currentTime)) {
            setMusicPosition(data.info.currentTime);
          }
          if (data.info.playerState === 0 && musicSyncRef.current.ownerPeerId === peerId) {
            playNextInQueue();
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [musicTrack, peerId, playNextInQueue]);

  const handleCreatePoll = (e) => {
    e?.preventDefault();
    const q = pollQuestion.trim();
    const opts = pollOptions.map((o) => o.trim()).filter(Boolean).slice(0, 4);
    if (!q || opts.length < 2) {
      setError('Anket için soru ve en az 2 seçenek gir.');
      return;
    }
    const poll = {
      id: `poll-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      question: q,
      options: opts,
      votes: {},
    };
    const msgId = poll.id;
    const author = name.trim() || 'Misafir';
    const ts = Date.now();
    appendChat({ id: msgId, fromPeerId: peerId, author, text: '', poll, ts, self: true });
    broadcastRoomEvent({ type: 'poll', id: msgId, author, poll, ts });
    setPollQuestion('');
    setPollOptions(['', '']);
    setShowPollModal(false);
  };

  const handleVotePoll = (pollId, optionIdx) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.poll?.id !== pollId) return m;
        const nextVotes = { ...(m.poll.votes || {}), [peerId]: optionIdx };
        return { ...m, poll: { ...m.poll, votes: nextVotes } };
      })
    );
    broadcastRoomEvent({ type: 'poll_vote', pollId, optionIdx });
  };

  const handleSendChat = async (e) => {
    e?.preventDefault();
    const text = chatText.trim();
    if (!text) return;
    const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const author = name.trim() || 'Misafir';
    const ts = Date.now();
    if (dmTargetId) {
      const targetPeer = peers.find((p) => p.peerId === dmTargetId);
      if (!targetPeer) {
        setDmTargetId('');
        return;
      }
      appendChat({
        id: msgId,
        fromPeerId: peerId,
        author,
        text,
        isDm: true,
        dmToName: targetPeer.name,
        ts,
        self: true,
      });
      broadcastRoomEvent({ id: msgId, type: 'dm', author, text, ts }, dmTargetId);
      setChatText('');
      return;
    }
    const packet = JSON.stringify({ id: msgId, type: 'chat', author, text, ts });
    Object.values(dcsRef.current).forEach((dc) => {
      if (dc.readyState === 'open') {
        try {
          dc.send(packet);
        } catch {
          // ignore
        }
      }
    });
    appendChat({ id: msgId, fromPeerId: peerId, author, text, ts, self: true });
    setChatText('');
    fetch('/api/voice-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'chat',
        peerId,
        fromName: author,
        roomCode,
        msgId,
        text,
        isReaction: false,
      }),
    }).catch(() => {});
  };

  const sendReaction = (emoji) => {
    const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const author = name.trim() || 'Misafir';
    const ts = Date.now();
    const packet = JSON.stringify({ id: msgId, type: 'react', author, text: emoji, ts });
    Object.values(dcsRef.current).forEach((dc) => {
      if (dc.readyState === 'open') {
        try {
          dc.send(packet);
        } catch {
          // ignore
        }
      }
    });
    appendChat({ id: msgId, fromPeerId: peerId, author, text: emoji, isReaction: true, ts, self: true });
    fetch('/api/voice-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'chat',
        peerId,
        fromName: author,
        roomCode,
        msgId,
        text: emoji,
        isReaction: true,
      }),
    }).catch(() => {});
  };

  const handleFileAttach = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('Dosya boyutu en fazla 8 MB olabilir.');
      return;
    }
    setSendingFile(true);
    setError('');
    try {
      const payload = await fileToPayload(file);
      const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const author = name.trim() || 'Misafir';
      const ts = Date.now();

      appendChat({ id: msgId, fromPeerId: peerId, author, text: '', file: payload, ts, self: true });

      const openDcs = Object.values(dcsRef.current).filter((dc) => dc.readyState === 'open');
      if (payload.dataUrl.length <= 620_000) {
        const packet = JSON.stringify({ id: msgId, type: 'file', author, file: payload, ts });
        openDcs.forEach((dc) => {
          try {
            dc.send(packet);
          } catch {
            // ignore
          }
        });
        await fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'chat',
            peerId,
            fromName: author,
            roomCode,
            msgId,
            text: '',
            file: payload,
            isReaction: false,
          }),
        }).catch(() => {});
      } else if (openDcs.length > 0) {
        const CHUNK = 28_000;
        const total = Math.ceil(payload.dataUrl.length / CHUNK);
        for (let idx = 0; idx < total; idx += 1) {
          const data = payload.dataUrl.slice(idx * CHUNK, (idx + 1) * CHUNK);
          const chunkPkt = JSON.stringify({
            type: 'file_chunk',
            id: msgId,
            idx,
            total,
            author,
            name: payload.name,
            mime: payload.mime,
            size: payload.size,
            ts,
            data,
          });
          openDcs.forEach((dc) => {
            try {
              dc.send(chunkPkt);
            } catch {
              // ignore
            }
          });
        }
      } else {
        setError('600 KB üzeri dosyalar için P2P veri kanalı henüz hazır değil; fotoğraflar her zaman gönderilir.');
      }
    } catch {
      setError('Dosya gönderilemedi.');
    } finally {
      setSendingFile(false);
    }
  };

  const toggleNoiseSuppression = async () => {
    const next = !noiseSuppression;
    setNoiseSuppression(next);
    if (micPermission === 'granted') {
      const tr = rawMicStreamRef.current?.getAudioTracks()?.[0];
      if (tr?.applyConstraints) {
        try {
          await tr.applyConstraints({
            noiseSuppression: next,
            echoCancellation,
            autoGainControl,
          });
          return;
        } catch {
          // fallback rebuild
        }
      }
      enableMicrophone(selectedDeviceId, {
        noiseSuppression: next,
        echoCancellation,
        autoGainControl,
      });
    }
  };

  const toggleEchoCancellation = async () => {
    const next = !echoCancellation;
    setEchoCancellation(next);
    if (micPermission === 'granted') {
      const tr = rawMicStreamRef.current?.getAudioTracks()?.[0];
      if (tr?.applyConstraints) {
        try {
          await tr.applyConstraints({
            noiseSuppression,
            echoCancellation: next,
            autoGainControl,
          });
          return;
        } catch {
          // fallback
        }
      }
      enableMicrophone(selectedDeviceId, {
        noiseSuppression,
        echoCancellation: next,
        autoGainControl,
      });
    }
  };

  const toggleAutoGain = async () => {
    const next = !autoGainControl;
    setAutoGainControl(next);
    if (micPermission === 'granted') {
      const tr = rawMicStreamRef.current?.getAudioTracks()?.[0];
      if (tr?.applyConstraints) {
        try {
          await tr.applyConstraints({
            noiseSuppression,
            echoCancellation,
            autoGainControl: next,
          });
          return;
        } catch {
          // fallback
        }
      }
      enableMicrophone(selectedDeviceId, {
        noiseSuppression,
        echoCancellation,
        autoGainControl: next,
      });
    }
  };

  const handleToggleLock = async () => {
    if (!isHost) return;
    try {
      const res = await fetch('/api/voice-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lock_room',
          peerId,
          roomCode,
          locked: !roomLocked,
        }),
      });
      const data = await res.json();
      if (data.ok) setRoomLocked(Boolean(data.roomLocked));
    } catch {
      // ignore
    }
  };

  const handleSavePasscode = async (overridePass = null) => {
    if (!isHost) return;
    const nextPass = typeof overridePass === 'string' ? overridePass.trim() : newPasscode.trim();
    try {
      const res = await fetch('/api/voice-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lock_room',
          peerId,
          roomCode,
          passcode: nextPass,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setHasPasscode(Boolean(data.hasPasscode));
        setRoomPasscode(data.hostPasscode || '');
        setPasscodeInput(data.hostPasscode || '');
        setNewPasscode('');
      }
    } catch {
      // ignore
    }
  };

  const handleCopyPasscode = () => {
    if (!roomPasscode) return;
    navigator.clipboard?.writeText(roomPasscode).catch(() => {});
    setCopiedPass(true);
    setTimeout(() => setCopiedPass(false), 1600);
  };

  const handleKick = async (targetPeerId) => {
    if (!isHost) return;
    try {
      await fetch('/api/voice-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'kick',
          peerId,
          roomCode,
          targetPeerId,
        }),
      });
    } catch {
      // ignore
    }
  };

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined' || !roomCode) return '';
    return `${window.location.origin}/ses?oda=${roomCode}`;
  }, [roomCode]);

  const participants = useMemo(
    () => [
      {
        peerId,
        name: name.trim() || 'Misafir',
        avatarEmoji,
        avatarTone,
        avatarPhoto: accountState.user?.avatar || '',
        badge: accountState.user?.badge || '',
        badgeLogo: accountState.user?.badgeLogo || '',
        badgeColor: accountState.user?.badgeColor || '',
        self: true,
        muted: !effectiveMicLive,
        deafened,
        hasMic: micPermission === 'granted',
        speaking: selfSpeaking && effectiveMicLive,
      },
      ...peers.map((p) => ({
        ...p,
        self: false,
        speaking: Boolean(remoteSpeaking[p.peerId]),
      })),
    ],
    [
      peerId,
      name,
      avatarEmoji,
      avatarTone,
      accountState.user?.avatar,
      effectiveMicLive,
      deafened,
      micPermission,
      selfSpeaking,
      peers,
      remoteSpeaking,
    ]
  );

  const stopScreenShare = useCallback(async () => {
    const stream = localScreenStreamRef.current;
    if (stream) {
      const trackIds = new Set(stream.getTracks().map((t) => t.id));
      stream.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current = null;
      Object.entries(pcsRef.current).forEach(async ([rpId, pc]) => {
        try {
          let removed = false;
          pc.getSenders().forEach((sender) => {
            if (sender.track && trackIds.has(sender.track.id)) {
              pc.removeTrack(sender);
              removed = true;
            }
          });
          if (removed && pc.signalingState === 'stable') {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal(rpId, 'offer', pc.localDescription);
          }
        } catch {
          // ignore
        }
      });
    }
    setLocalScreenStream(null);
    setScreenSharing(false);
    Object.keys(pcsRef.current).forEach((rpId) => {
      sendSignal(rpId, 'screen_state', { sharing: false });
    });
  }, [sendSignal]);

  const startScreenShare = useCallback(async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setError('Bu tarayıcı ekran yansıtmayı desteklemiyor.');
      return;
    }
    setError('');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: true,
      });
      localScreenStreamRef.current = stream;
      setLocalScreenStream(stream);
      setScreenSharing(true);
      setFocusedScreenPeer('self');

      const tracks = stream.getTracks();
      const videoTrack = stream.getVideoTracks()?.[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare();
        };
      }

      Object.entries(pcsRef.current).forEach(([rpId, pc]) => {
        tracks.forEach((tr) => pc.addTrack(tr, stream));
        sendSignal(rpId, 'screen_state', { sharing: true });
      });
    } catch (err) {
      if (err?.name !== 'AbortError' && err?.name !== 'NotAllowedError') {
        setError('Ekran yansıtma başlatılamadı.');
      }
    }
  }, [screenSharing, stopScreenShare, sendSignal]);

  const screenEntries = useMemo(() => {
    const entries = [];
    if (localScreenStream) {
      entries.push({
        id: 'self',
        name: `${name.trim() || 'Sen'} (Ekranın)`,
        stream: localScreenStream,
        self: true,
      });
    }
    Object.entries(remoteScreenStreams).forEach(([id, stream]) => {
      const p = peers.find((item) => item.peerId === id);
      entries.push({
        id,
        name: p?.name || 'Katılımcı',
        stream,
        self: false,
      });
    });
    return entries;
  }, [localScreenStream, remoteScreenStreams, peers, name]);

  const displayedScreenEntry = useMemo(() => {
    if (screenEntries.length === 0) return null;
    return screenEntries.find((e) => e.id === focusedScreenPeer) || screenEntries[0];
  }, [screenEntries, focusedScreenPeer]);

  const toggleScreenFullscreen = useCallback(async () => {
    const el = screenStageRef.current;
    if (screenExpanded || (typeof document !== 'undefined' && document.fullscreenElement)) {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
      try {
        window.screen?.orientation?.unlock?.();
      } catch {
        // ignore
      }
      setScreenExpanded(false);
      setForceLandscape(false);
      setScreenControlsVisible(true);
      return;
    }

    if (typeof window !== 'undefined' && !embedded) {
      window.history.pushState({ koraSesFs: true }, '');
    }

    if (el?.requestFullscreen) {
      try {
        await el.requestFullscreen();
      } catch {
        // fallback to viewport overlay
      }
    }

    setScreenExpanded(true);
    setScreenControlsVisible(false);

    let lockedNative = false;
    try {
      if (window.screen?.orientation?.lock) {
        await window.screen.orientation.lock('landscape');
        lockedNative = true;
      }
    } catch {
      lockedNative = false;
    }

    // On mobile portrait (e.g. iOS Safari where orientation.lock is unsupported), auto-rotate to landscape CSS
    if (!lockedNative && typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth < 1024) {
      setForceLandscape(true);
    }
  }, [screenExpanded, embedded]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setScreenExpanded(false);
        setForceLandscape(false);
        setScreenControlsVisible(true);
        try {
          window.screen?.orientation?.unlock?.();
        } catch {
          // ignore
        }
      } else {
        setScreenExpanded(true);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!screenExpanded || !embedded || typeof window === 'undefined') return undefined;
    window.history.pushState({ koraSesFs: true }, '');
    const onEmbeddedBack = () => {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      try {
        window.screen?.orientation?.unlock?.();
      } catch {
        // ignore
      }
      setScreenExpanded(false);
      setForceLandscape(false);
      setScreenControlsVisible(true);
    };
    window.addEventListener('popstate', onEmbeddedBack, { once: true });
    return () => window.removeEventListener('popstate', onEmbeddedBack);
  }, [screenExpanded, embedded]);

  const renderDocPipContent = useCallback(
    (win) => {
      if (!win || win.closed) return;
      const doc = win.document;
      const root = doc.getElementById('kora-pip-root');
      if (!root) return;
      const activeSpeakers = participants.filter((p) => p.speaking);
      const shown =
        overlayMode === 'all'
          ? participants.slice(0, 6)
          : (activeSpeakers.length > 0 ? activeSpeakers : participants.slice(0, 2)).slice(0, 4);

      root.replaceChildren();

      const header = doc.createElement('div');
      header.style.cssText =
        'display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(255,255,255,0.03);';
      const title = doc.createElement('div');
      title.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;font-weight:700;color:#e2e8f0;';
      const dot = doc.createElement('span');
      dot.style.cssText = 'width:8px;height:8px;border-radius:999px;background:#34d399;box-shadow:0 0 8px #34d399;';
      title.append(dot, doc.createTextNode(`Kora Ses • ${roomCode || 'Oda'} (${participants.length})`));

      const actions = doc.createElement('div');
      actions.style.cssText = 'display:flex;gap:6px;';
      const muteBtn = doc.createElement('button');
      muteBtn.textContent = effectiveMicLive ? 'Mikrofon' : 'Sessiz';
      muteBtn.style.cssText = `cursor:pointer;border-radius:8px;border:1px solid ${
        effectiveMicLive ? 'rgba(52,211,153,0.4)' : 'rgba(244,63,94,0.45)'
      };background:${
        effectiveMicLive ? 'rgba(16,185,129,0.18)' : 'rgba(244,63,94,0.2)'
      };color:#fff;font-size:11px;font-weight:600;padding:3px 8px;`;
      muteBtn.onclick = () => setMuted((v) => !v);
      actions.append(muteBtn);
      header.append(title, actions);
      root.append(header);

      const list = doc.createElement('div');
      list.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px;';
      shown.forEach((p) => {
        const card = doc.createElement('div');
        card.style.cssText = `display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;border:1px solid ${
          p.speaking ? 'rgba(52,211,153,0.65)' : 'rgba(255,255,255,0.1)'
        };background:${
          p.speaking ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.04)'
        };flex:1 1 120px;min-width:0;`;
        const av = doc.createElement('div');
        av.textContent = (p.name || '?').slice(0, 1).toUpperCase();
        av.style.cssText = `width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0;background:${
          p.speaking ? '#34d399' : '#334155'
        };color:${p.speaking ? '#052e16' : '#fff'};`;
        const nm = doc.createElement('span');
        nm.textContent = p.name;
        nm.style.cssText =
          'font-size:12px;font-weight:600;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        card.append(av, nm);
        list.append(card);
      });
      root.append(list);
    },
    [participants, overlayMode, roomCode, effectiveMicLive]
  );

  useEffect(() => {
    if (pipOpen && docPipWinRef.current && !docPipWinRef.current.closed) {
      renderDocPipContent(docPipWinRef.current);
    }
  }, [pipOpen, renderDocPipContent]);

  const togglePipOverlay = useCallback(async () => {
    if (typeof document === 'undefined') return;
    if (docPipWinRef.current && !docPipWinRef.current.closed) {
      docPipWinRef.current.close();
      docPipWinRef.current = null;
      setPipOpen(false);
      return;
    }
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture().catch(() => {});
      setPipOpen(false);
      return;
    }

    // Prefer clean compact HTML Document Picture-in-Picture on desktop Chrome/Edge when not screen-sharing
    if (!displayedScreenEntry && typeof window !== 'undefined' && window.documentPictureInPicture?.requestWindow) {
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 320,
          height: 175,
        });
        pipWin.document.body.style.cssText =
          'margin:0;background:#080b12;color:#fff;font-family:system-ui,-apple-system,sans-serif;overflow:hidden;';
        const root = pipWin.document.createElement('div');
        root.id = 'kora-pip-root';
        pipWin.document.body.append(root);
        docPipWinRef.current = pipWin;
        pipWin.addEventListener('pagehide', () => {
          docPipWinRef.current = null;
          setPipOpen(false);
        });
        renderDocPipContent(pipWin);
        setPipOpen(true);
        return;
      } catch {
        // fallback to canvas PiP
      }
    }

    const video = pipVideoRef.current;
    const canvas = pipCanvasRef.current;
    if (!video || !canvas || !document.pictureInPictureEnabled || !video.requestPictureInPicture) {
      setInAppPopupEnabled(true);
      setInAppPopupDismissed(false);
      return;
    }
    try {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#080b12';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      if (!video.srcObject && canvas.captureStream) {
        video.srcObject = canvas.captureStream(15);
      }
      await video.play().catch(() => {});
      if (video.readyState < 1) {
        await new Promise((resolve) => {
          const done = () => {
            video.removeEventListener('loadedmetadata', done);
            resolve();
          };
          video.addEventListener('loadedmetadata', done, { once: true });
          setTimeout(done, 450);
        });
      }
      await video.requestPictureInPicture();
      setPipOpen(true);
    } catch {
      setInAppPopupEnabled(true);
      setInAppPopupDismissed(false);
    }
  }, [displayedScreenEntry, renderDocPipContent]);

  autoPipRef.current = () => {
    if (!inRoom || pipOpen || !inAppPopupEnabled) return;
    togglePipOverlay();
  };

  // Keep PiP hidden screen video synced with active screen share
  useEffect(() => {
    const sv = pipScreenVideoRef.current;
    if (!sv) return;
    if (displayedScreenEntry?.stream) {
      if (sv.srcObject !== displayedScreenEntry.stream) {
        sv.srcObject = displayedScreenEntry.stream;
      }
      sv.play?.().catch(() => {});
    } else {
      sv.srcObject = null;
    }
  }, [displayedScreenEntry]);

  // Listen to native PiP close button
  useEffect(() => {
    const video = pipVideoRef.current;
    if (!video) return undefined;
    const onLeave = () => setPipOpen(false);
    video.addEventListener('leavepictureinpicture', onLeave);
    return () => video.removeEventListener('leavepictureinpicture', onLeave);
  }, [inRoom]);

  // Render live Canvas frame for Always-on-Top PiP Popup
  useEffect(() => {
    if (!inRoom || !pipOpen) return undefined;
    const canvas = pipCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#0b101d');
      bgGrad.addColorStop(1, '#06080f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const sv = pipScreenVideoRef.current;
      const hasScreen = Boolean(displayedScreenEntry && sv && sv.readyState >= 2);
      if (hasScreen) {
        const vw = sv.videoWidth || w;
        const vh = sv.videoHeight || h;
        const scale = Math.min(w / vw, h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.drawImage(sv, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }

      const activeSpeakers = participants.filter((p) => p.speaking);
      const list =
        overlayMode === 'all'
          ? participants.slice(0, 5)
          : (activeSpeakers.length > 0 ? activeSpeakers : participants.slice(0, 2)).slice(0, 4);

      const chipH = overlayMode === 'compact' ? 32 : 38;
      const chipW = overlayMode === 'compact' ? 176 : 220;
      const pad = 14;
      const topSafe = 50; // Keep clear of Chrome's native PiP URL bar
      const isRight = overlayPosition.includes('right');
      const isBottom = overlayPosition.includes('bottom');

      list.forEach((p, idx) => {
        const x = isRight ? w - chipW - pad : pad;
        const y = isBottom
          ? h - pad - chipH - idx * (chipH + 8)
          : topSafe + idx * (chipH + 8);

        ctx.fillStyle = p.speaking ? 'rgba(6, 78, 59, 0.92)' : 'rgba(15, 20, 32, 0.9)';
        ctx.beginPath();
        ctx.roundRect(x, y, chipW, chipH, 12);
        ctx.fill();
        ctx.strokeStyle = p.speaking ? '#34d399' : 'rgba(255,255,255,0.14)';
        ctx.lineWidth = p.speaking ? 2 : 1;
        ctx.stroke();

        ctx.fillStyle = p.speaking ? '#34d399' : '#334155';
        ctx.beginPath();
        ctx.arc(x + 20, y + chipH / 2, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.speaking ? '#052e16' : '#ffffff';
        ctx.font = '700 12px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText((p.name || '?').slice(0, 1).toUpperCase(), x + 20, y + chipH / 2 + 4);

        ctx.textAlign = 'left';
        ctx.fillStyle = p.speaking ? '#ecfdf5' : '#e2e8f0';
        ctx.font = '600 13px system-ui, -apple-system, sans-serif';
        const label = p.speaking ? `${p.name}` : p.muted ? `${p.name} (Sessiz)` : p.name;
        ctx.fillText(label.slice(0, 20), x + 40, y + chipH / 2 + 4);
      });
    };

    draw();
    const timer = setInterval(draw, 80);
    return () => clearInterval(timer);
  }, [inRoom, pipOpen, participants, displayedScreenEntry, overlayPosition, overlayMode, roomCode]);

  // KICKED / REJOIN REQUEST VIEW
  if (!inRoom && kickedState) {
    return (
      <div
        className={`relative flex w-full flex-col items-center justify-center overflow-hidden bg-[#07080d] px-4 py-6 text-white ${
          embedded ? 'h-full' : 'min-h-[100dvh]'
        }`}
      >
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-rose-400/25 bg-[#0e1018]/90 p-6 text-center shadow-2xl backdrop-blur-2xl sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
            {kickedState.status === 'banned' ? <Ban className="h-7 w-7" /> : <UserX className="h-7 w-7" />}
          </div>
          <h2 className="mt-4 text-lg font-semibold">
            {kickedState.status === 'banned'
              ? 'Kalıcı Olarak Engellendin'
              : kickedState.status === 'closed'
                ? 'Oda Kapandı'
                : 'Odadan Çıkarıldın'}
          </h2>
          <p className="mt-1.5 text-xs text-white/65">
            {kickedState.status === 'banned'
              ? `${kickedState.roomCode} odasının kurucusu tekrar katılma isteklerini kalıcı olarak kapattı.`
              : kickedState.status === 'pending'
                ? `${kickedState.roomCode} oda kurucusuna isteğin iletildi, onay bekleniyor...`
                : kickedState.status === 'rejected'
                  ? 'Kurucu isteğini şimdilik reddetti. Tekrar istek gönderebilirsin.'
                  : kickedState.status === 'closed'
                    ? 'Oda şu an aktif değil.'
                    : `${kickedState.roomCode} odasından çıkarıldın.`}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            {kickedState.status !== 'banned' && kickedState.status !== 'closed' && (
              <button
                type="button"
                disabled={kickedState.status === 'pending'}
                onClick={handleRequestRejoin}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-400 py-3 text-xs font-semibold text-black hover:opacity-90 disabled:opacity-50"
              >
                <UserCheck className="h-4 w-4" />
                {kickedState.status === 'pending'
                  ? 'Onay Bekleniyor...'
                  : 'Tekrar Katılma İsteği Gönder'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setKickedState(null)}
              className="w-full cursor-pointer rounded-2xl border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-white/80 hover:bg-white/10"
            >
              Lobiye Dön
            </button>
          </div>
        </div>
      </div>
    );
  }

  // LOBBY VIEW
  if (!inRoom) {
    return (
      <div
        className={`relative flex w-full flex-col items-center justify-center overflow-hidden bg-[#07080d] px-4 py-6 text-white ${
          embedded ? 'h-full' : 'min-h-[100dvh]'
        }`}
      >
        {!embedded && (
          <button
            type="button"
            onClick={() => setAccountDrawerOpen(true)}
            aria-label="Hesap ve Menü"
            className="fixed top-4 right-4 z-40 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xl hover:bg-white/20"
          >
            {accountState.user ? (
              <>
                {accountState.user.avatar ? (
                  <img src={accountState.user.avatar} alt="" className="h-5 w-5 rounded-full object-cover" />
                ) : (
                  <span
                    style={{ backgroundColor: accountState.user.bgColor || '#10b981' }}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-black"
                  >
                    {accountState.user.username.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span>{accountState.user.username}</span>
              </>
            ) : (
              <>
                <Menu className="h-4 w-4" />
                <span>Menü</span>
              </>
            )}
            {(accountState.requests?.length || 0) + (accountState.invites?.length || 0) + (accountState.dmUnread?.total || 0) > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-bold text-black">
                {(accountState.requests?.length || 0) + (accountState.invites?.length || 0) + (accountState.dmUnread?.total || 0)}
              </span>
            )}
          </button>
        )}
        {!embedded && (
          <AccountDrawer
            open={accountDrawerOpen}
            onClose={() => {
              setAccountDrawerOpen(false);
              setAccountInitialDmFriend(null);
            }}
            accountState={accountState}
            onAccountUpdate={(next) => {
              setAccountState(next);
              if (next.user) setName((prev) => (prev.trim() ? prev : next.user.username));
            }}
            initialDmFriend={accountInitialDmFriend}
            currentToolLabel="Kora Ses"
            onInviteFriendToVoice={async (friend) => {
              const code = randomRoomCode();
              await accountPost('invite_friend', { targetNorm: friend.norm, roomCode: code });
              setAccountDrawerOpen(false);
              handleJoinRoom(code);
            }}
          />
        )}
        {!embedded && (() => {
          const activeInv = accountState.invites?.find((i) => i.kind !== 'join_approved');
          if (!activeInv) return null;
          return (
            <div className="fixed inset-x-0 top-16 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-[#0d121a]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-2xl">
              <div className="flex min-w-0 items-center gap-2">
                <PhoneCall className="h-4 w-4 shrink-0 animate-pulse text-emerald-300" />
                <span className="truncate font-semibold text-emerald-200">
                  {activeInv.kind === 'join_request'
                    ? `${activeInv.fromName} ses odana katılmak istiyor (${activeInv.roomCode})`
                    : activeInv.kind === 'drop'
                      ? `${activeInv.fromName} Kora Drop odasına davet ediyor (${activeInv.roomCode})`
                      : `${activeInv.fromName} ses odasına davet ediyor (${activeInv.roomCode})`}
                </span>
              </div>
              <div className="flex shrink-0 gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    if (activeInv.kind === 'join_request') {
                      const res = await accountPost('accept_join_request', {
                        inviteId: activeInv.id,
                        fromNorm: activeInv.fromNorm,
                        roomCode: activeInv.roomCode,
                      });
                      if (res.ok) setAccountState((prev) => ({ ...prev, invites: res.invites || [] }));
                      return;
                    }
                    await accountPost('dismiss_invite', { inviteId: activeInv.id });
                    if (activeInv.kind === 'drop') {
                      window.location.href = `/kora-drop?oda=${activeInv.roomCode}`;
                    } else {
                      handleJoinRoom(activeInv.roomCode);
                    }
                  }}
                  className="cursor-pointer rounded-xl bg-emerald-400 px-3 py-1 font-semibold text-black"
                >
                  {activeInv.kind === 'join_request' ? 'Odaya Al' : 'Katıl'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await accountPost('dismiss_invite', { inviteId: activeInv.id });
                    if (res.ok) setAccountState((prev) => ({ ...prev, invites: res.invites || [] }));
                  }}
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-white/75"
                >
                  Reddet
                </button>
              </div>
            </div>
          );
        })()}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-emerald-500/15 blur-[120px]"
        />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/12 bg-[#0e1018]/90 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.6)] backdrop-blur-2xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_32px_rgba(16,185,129,0.28)]">
              <Headphones className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">Kora Ses</h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-white/60">
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5">
                <Shield className="h-3 w-3 text-emerald-400" />
                Kayıtsız &amp; Şifreli P2P
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5">
                <Mic className="h-3 w-3 text-sky-400" />
                Mikrofon sadece sen basınca
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-3.5">
            <div>
              <input
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Adın"
                className="w-full rounded-2xl border border-white/12 bg-black/40 px-4 py-3 text-sm text-white placeholder-white/35 focus:border-emerald-400/60 focus:outline-none"
              />
              {/* Avatar Emoji & Color Picker */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/30 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1">
                  {AVATAR_EMOJIS.map((em) => (
                    <button
                      key={em || 'initial'}
                      type="button"
                      onClick={() => setAvatarEmoji(em)}
                      title={em ? `İkon: ${em}` : 'Baş harf'}
                      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border text-xs font-bold transition-transform ${
                        avatarEmoji === em
                          ? 'scale-105 border-emerald-400 bg-emerald-500/25 text-white'
                          : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
                      }`}
                    >
                      {em || (name.trim() || 'A').slice(0, 1).toLocaleUpperCase('tr-TR')}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {AVATAR_TONES.map((toneCls, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAvatarTone(idx)}
                      aria-label={`Renk ${idx + 1}`}
                      className={`h-5 w-5 cursor-pointer rounded-full border bg-gradient-to-br transition-transform ${toneCls} ${
                        avatarTone === idx ? 'scale-110 ring-2 ring-white/80' : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={12}
                value={roomInput}
                onChange={(e) =>
                  setRoomInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="Oda Kodu"
                className="min-w-0 flex-1 rounded-2xl border border-white/12 bg-black/40 px-4 py-3 font-mono text-sm tracking-widest text-white placeholder-white/35 focus:border-emerald-400/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassInput((v) => !v)}
                aria-label="Oda Şifresi"
                title="İsteğe bağlı oda şifresi"
                className={`flex shrink-0 cursor-pointer items-center justify-center rounded-2xl border px-3.5 transition-colors ${
                  showPassInput || passcodeInput
                    ? 'border-amber-400/45 bg-amber-500/15 text-amber-300'
                    : 'border-white/12 bg-white/5 text-white/60 hover:text-white'
                }`}
              >
                <KeyRound className="h-4 w-4" />
              </button>
            </div>

            {(showPassInput || passcodeInput) && (
              <input
                type="password"
                maxLength={32}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Oda şifresi (isteğe bağlı)"
                className="w-full rounded-2xl border border-amber-400/30 bg-black/40 px-4 py-2.5 text-xs text-white placeholder-white/35 focus:border-amber-400 focus:outline-none"
              />
            )}

            {recentRooms.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-white/50">Son Girilen Odalar (Tek Tıkla Katıl)</p>
                <div className="flex flex-wrap gap-1.5">
                  {recentRooms.map((r) => (
                    <div
                      key={r.code}
                      className="inline-flex items-center overflow-hidden rounded-xl border border-white/12 bg-white/5 text-xs"
                    >
                      <button
                        type="button"
                        disabled={joining}
                        onClick={() => handleJoinRoom(r.code)}
                        className="cursor-pointer px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-emerald-200 hover:bg-emerald-500/15 disabled:opacity-45"
                      >
                        {r.code}
                      </button>
                      <button
                        type="button"
                        aria-label={`${r.code} odasını kaldır`}
                        onClick={() => {
                          setRecentRooms((prev) => {
                            const next = prev.filter((item) => item.code !== r.code);
                            try {
                              localStorage.setItem('kora-ses-recent-rooms', JSON.stringify(next));
                            } catch {
                              // ignore
                            }
                            return next;
                          });
                        }}
                        className="cursor-pointer border-l border-white/10 px-1.5 py-1.5 text-white/40 hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={joining}
                onClick={() => handleJoinRoom(randomRoomCode())}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 py-3 text-xs font-semibold text-emerald-200 transition-all hover:bg-emerald-500/30 disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                Yeni Oda Kur
              </button>
              <button
                type="button"
                disabled={joining || !roomInput.trim()}
                onClick={() => handleJoinRoom(roomInput)}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-white py-3 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                <Radio className="h-4 w-4" />
                Odaya Katıl
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ROOM VIEW
  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden bg-[#07080d] text-white ${
        embedded ? 'h-full' : 'h-[100dvh]'
      }`}
    >
      {/* Remote audio sinks */}
      {Object.entries(remoteStreams).map(([id, stream]) => (
        <RemoteAudioSink
          key={id}
          stream={stream}
          deafened={deafened}
          volume={((peerVolumes[id] ?? 100) / 100) * (masterVolPct / 100)}
        />
      ))}
      {Object.entries(remoteExtraAudioStreams).map(([key, stream]) => (
        <RemoteAudioSink
          key={key}
          stream={stream}
          deafened={deafened || musicMuted}
          volume={musicVolumePct / 100}
        />
      ))}

      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-1.5 border-b border-white/10 bg-[#0c0e16]/90 px-3 py-2 backdrop-blur-xl sm:gap-2 sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 sm:flex">
            <Headphones className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(roomCode).catch(() => {});
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 1600);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-white/12 bg-white/5 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-white hover:bg-white/10 sm:gap-1.5 sm:px-3 sm:text-xs"
            title="Oda kodunu kopyala"
          >
            <span>{roomCode}</span>
            {copiedCode ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3 text-white/50" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(inviteUrl).catch(() => {});
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 1600);
            }}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 sm:px-2.5"
            title="Davet linkini kopyala"
          >
            {copiedLink ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
            <span className="hidden sm:inline">{copiedLink ? 'Kopyalandı' : 'Davet'}</span>
          </button>
          {roomLocked && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 p-1 text-rose-300">
              <Lock className="h-3 w-3" />
            </span>
          )}
          {hasPasscode && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 p-1 text-amber-300">
              <KeyRound className="h-3 w-3" />
            </span>
          )}
        </div>

        <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setShowRoomInfo((v) => !v)}
            title="Oda süresi ve bağlantı kalitesi (ms)"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs ${
              showRoomInfo
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            <span>{participants.length}/8</span>
          </button>

          {showRoomInfo && (
            <div className="absolute top-full right-0 z-50 mt-2 w-60 rounded-2xl border border-white/15 bg-[#0e1018]/95 p-3 text-xs shadow-2xl backdrop-blur-2xl">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                  Oda &amp; Bağlantı
                </span>
                <button
                  type="button"
                  onClick={() => setShowRoomInfo(false)}
                  className="cursor-pointer rounded-md p-0.5 text-white/50 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between text-white/75">
                  <span>Oda Süresi</span>
                  <span className="font-mono font-semibold text-white">
                    {formatElapsed(roomElapsedSec)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-white/75">
                  <span>Sinyal Gecikmesi</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {signalPingMs !== null ? `${signalPingMs} ms` : '—'}
                  </span>
                </div>
                {peers.map((p) => (
                  <div key={p.peerId} className="flex items-center justify-between text-white/70">
                    <span className="max-w-[120px] truncate">{p.name} (P2P)</span>
                    <span className="font-mono text-sky-300">
                      {peerPings[p.peerId] !== undefined ? `${peerPings[p.peerId]} ms` : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowAudioPanel((v) => !v)}
            aria-label="Ses Ayarları"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors sm:px-3 ${
              showAudioPanel
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-white/12 bg-white/5 text-white/80 hover:bg-white/10'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ses &amp; Oda</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmExitOpen(true)}
            aria-label="Odadan Ayrıl"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35 sm:px-3"
          >
            <PhoneOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Çık</span>
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={() => setAccountDrawerOpen(true)}
              aria-label="Hesap ve Menü"
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/85 hover:bg-white/15"
            >
              <Menu className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Host Rejoin Requests Banner */}
      {isHost && joinRequests.length > 0 && (
        <div className="shrink-0 space-y-2 border-b border-amber-400/25 bg-amber-500/10 px-4 py-2.5">
          {joinRequests.map((req) => (
            <div key={req.peerId} className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-amber-200">
                <strong className="text-white">{req.name}</strong> odaya tekrar katılmak istiyor
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleResolveRejoin(req.peerId, 'approve')}
                  className="cursor-pointer rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-semibold text-black hover:opacity-90"
                >
                  Onayla
                </button>
                <button
                  type="button"
                  onClick={() => handleResolveRejoin(req.peerId, 'reject_temp')}
                  className="cursor-pointer rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  Geçici Reddet
                </button>
                <button
                  type="button"
                  onClick={() => handleResolveRejoin(req.peerId, 'reject_perm')}
                  className="cursor-pointer rounded-full border border-rose-400/45 bg-rose-500/20 px-3 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/35"
                >
                  Kalıcı Engelle
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="flex shrink-0 gap-1 border-b border-white/10 bg-[#0a0c13] px-3 py-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('voice')}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold ${
            mobileTab === 'voice' ? 'bg-white text-black' : 'text-white/60'
          }`}
        >
          <Headphones className="h-3.5 w-3.5" />
          <span>Ses ({participants.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('chat')}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold ${
            mobileTab === 'chat' ? 'bg-white text-black' : 'text-white/60'
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span>Sohbet</span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-black">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Main Content */}
      <div className="relative grid min-h-0 flex-1 lg:grid-cols-12">
        {/* Closable In-App Floating Speaker Popup (when on Chat tab or Screen Share theater) */}
        {inAppPopupEnabled &&
          !inAppPopupDismissed &&
          (mobileTab === 'chat' || Boolean(displayedScreenEntry)) && (() => {
            const activeSpeakers = participants.filter((p) => p.speaking);
            const shown =
              overlayMode === 'all'
                ? participants.slice(0, 4)
                : (activeSpeakers.length > 0 ? activeSpeakers : participants.slice(0, 1)).slice(0, 3);
            const posCls =
              overlayPosition === 'top-right'
                ? 'top-3 right-3'
                : overlayPosition === 'bottom-left'
                  ? 'bottom-3 left-3'
                  : overlayPosition === 'bottom-right'
                    ? 'right-3 bottom-3'
                    : 'top-3 left-3';
            return (
              <div
                className={`pointer-events-auto absolute z-30 flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-[#0c0f19]/92 p-2 shadow-2xl backdrop-blur-xl ${posCls}`}
              >
                <div className="flex items-center justify-between gap-3 px-1">
                  <span className="text-[10px] font-semibold text-white/60">
                    {activeSpeakers.length > 0 ? 'Konuşuyor' : 'Ses Özeti'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInAppPopupDismissed(true)}
                    title="Popup'ı Kapat"
                    className="cursor-pointer rounded-md p-0.5 text-white/50 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                {shown.map((sp) => (
                  <div
                    key={sp.peerId}
                    className={`flex items-center gap-2 rounded-xl border px-2 py-1 text-[11px] ${
                      sp.speaking
                        ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-100'
                        : 'border-white/10 bg-white/5 text-white/75'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                        sp.speaking ? 'bg-emerald-400 text-black' : 'bg-white/15 text-white'
                      }`}
                    >
                      {(sp.name || '?').slice(0, 1).toLocaleUpperCase('tr-TR')}
                    </span>
                    <span className="max-w-[110px] truncate font-medium">{sp.name}</span>
                  </div>
                ))}
              </div>
            );
          })()}

        {/* Voice Stage */}
        <section
          className={`flex min-h-0 flex-col overflow-y-auto p-4 sm:p-6 lg:col-span-7 ${
            mobileTab === 'voice' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {displayedScreenEntry && (
            <div
              ref={screenStageRef}
              className={`mb-3 shrink-0 overflow-hidden rounded-3xl border border-sky-400/35 bg-black/95 shadow-2xl ${
                screenExpanded
                  ? forceLandscape
                    ? 'fixed top-1/2 left-1/2 z-[999] flex h-[100dvw] w-[100dvh] -translate-x-1/2 -translate-y-1/2 rotate-90 flex-col rounded-none border-0 bg-[#05070c]'
                    : 'fixed inset-0 z-[999] flex flex-col rounded-none border-0 bg-[#05070c]'
                  : ''
              }`}
            >
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d1019]/90 px-3.5 py-2 backdrop-blur-md transition-opacity duration-200 ${
                  screenExpanded
                    ? `absolute inset-x-0 top-0 z-30 ${
                        screenControlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
                      }`
                    : ''
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-200">
                  <Monitor className="h-4 w-4 text-sky-400" />
                  <span>{displayedScreenEntry.name}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {screenEntries.length > 1 &&
                    screenEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setFocusedScreenPeer(entry.id)}
                        className={`cursor-pointer rounded-lg px-2 py-1 text-[10px] font-semibold ${
                          displayedScreenEntry.id === entry.id
                            ? 'bg-sky-400 text-black'
                            : 'bg-white/10 text-white/70 hover:text-white'
                        }`}
                      >
                        {entry.self ? 'Sen' : entry.name}
                      </button>
                    ))}
                  {screenExpanded && (
                    <button
                      type="button"
                      onClick={() => {
                        setFsChatOpen((v) => !v);
                        setFsToast(null);
                      }}
                      title="Sohbeti Aç/Kapat"
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors ${
                        fsChatOpen
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/15 bg-white/5 text-white/85 hover:text-white'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Sohbet</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={toggleScreenFullscreen}
                    title={screenExpanded ? 'Tam Ekrandan Çık' : 'Tam Ekran'}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-medium text-white/85 hover:text-white"
                  >
                    {screenExpanded ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">{screenExpanded ? 'Küçült' : 'Tam Ekran'}</span>
                  </button>
                  {displayedScreenEntry.self && (
                    <button
                      type="button"
                      onClick={stopScreenShare}
                      className="cursor-pointer rounded-lg bg-rose-500/85 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-rose-500"
                    >
                      Yayını Durdur
                    </button>
                  )}
                </div>
              </div>
              <div
                onClick={() => {
                  if (screenExpanded) setScreenControlsVisible((v) => !v);
                }}
                className={`relative bg-black ${
                  screenExpanded ? 'min-h-0 flex-1' : 'h-[205px] w-full sm:h-auto sm:aspect-video sm:max-h-[360px]'
                }`}
              >
                <ScreenVideoTile
                  stream={displayedScreenEntry.stream}
                  className="h-full w-full object-contain"
                />

                {/* Fullscreen Top Drop-Down Chat Notification (swipe up/sideways or click X to dismiss, tap body to open side chat) */}
                {screenExpanded && fsToast && !fsChatOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      if (e.target.closest('button[data-fs-toast-close]')) return;
                      e.currentTarget.setPointerCapture?.(e.pointerId);
                      setFsToastDrag({
                        active: true,
                        startX: e.clientX,
                        startY: e.clientY,
                        dx: 0,
                        dy: 0,
                      });
                    }}
                    onPointerMove={(e) => {
                      if (!fsToastDrag.active) return;
                      const dx = e.clientX - fsToastDrag.startX;
                      const dy = Math.min(18, e.clientY - fsToastDrag.startY);
                      setFsToastDrag((prev) => ({ ...prev, dx, dy }));
                    }}
                    onPointerUp={(e) => {
                      if (!fsToastDrag.active) return;
                      const dx = e.clientX - fsToastDrag.startX;
                      const dy = e.clientY - fsToastDrag.startY;
                      setFsToastDrag({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });
                      if (dy < -26 || Math.abs(dx) > 46) {
                        setFsToast(null);
                      } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
                        setFsToast(null);
                        setFsChatOpen(true);
                      }
                    }}
                    onPointerCancel={() => {
                      setFsToastDrag({ active: false, startX: 0, startY: 0, dx: 0, dy: 0 });
                    }}
                    style={{
                      transform: `translate(calc(-50% + ${fsToastDrag.dx}px), ${fsToastDrag.dy}px)`,
                      opacity: Math.max(
                        0.2,
                        1 - Math.max(Math.abs(fsToastDrag.dx) / 140, Math.max(0, -fsToastDrag.dy) / 80)
                      ),
                      transition: fsToastDrag.active ? 'none' : 'transform 280ms cubic-bezier(0.22,1,0.36,1), opacity 220ms ease',
                    }}
                    className="animate-in fade-in slide-in-from-top-4 absolute top-3 left-1/2 z-40 flex w-[min(92%,23rem)] cursor-pointer touch-none select-none items-start gap-2.5 rounded-2xl border border-emerald-400/35 bg-[#0d1019]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-2xl"
                  >
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                      <MessageSquare className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-white">{fsToast.author}</span>
                        {fsToast.isDm && (
                          <span className="rounded bg-violet-500/25 px-1.5 py-0.5 text-[9px] font-semibold text-violet-200">
                            Fısıltı
                          </span>
                        )}
                        <span className="text-[10px] text-white/40">· dokun: yanıtla</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-white/80">{fsToast.preview}</p>
                    </div>
                    <button
                      type="button"
                      data-fs-toast-close="1"
                      aria-label="Bildirimi kapat"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFsToast(null);
                      }}
                      className="shrink-0 cursor-pointer rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Fullscreen Side Chat Drawer */}
                {screenExpanded && fsChatOpen && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-y-0 right-0 z-50 flex w-[min(86%,21rem)] flex-col border-l border-white/15 bg-[#0c0e16]/95 shadow-2xl backdrop-blur-2xl"
                  >
                    <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200">
                        <MessageSquare className="h-4 w-4" />
                        Oda Sohbeti
                      </span>
                      <button
                        type="button"
                        onClick={() => setFsChatOpen(false)}
                        aria-label="Sohbeti kapat"
                        className="cursor-pointer rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex-1 space-y-2 overflow-y-auto p-3">
                      {messages.length === 0 ? (
                        <p className="py-8 text-center text-xs text-white/40">Henüz mesaj yok.</p>
                      ) : (
                        messages.map((m) => (
                          <div
                            key={m.id}
                            className={`rounded-2xl border px-3 py-2 text-xs ${
                              m.self
                                ? 'ml-6 border-emerald-400/25 bg-emerald-500/15 text-emerald-50'
                                : 'mr-6 border-white/10 bg-white/[0.04] text-white/90'
                            }`}
                          >
                            <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] text-white/50">
                              <span className="font-semibold text-white/80">{m.author}</span>
                              {m.isDm && <span className="text-violet-300">Fısıltı</span>}
                            </div>
                            {m.text && <p className="break-words">{m.text}</p>}
                            {m.file && <p className="text-[11px] text-sky-300">📎 {m.file.name}</p>}
                            {m.poll && <p className="text-[11px] text-amber-300">📊 {m.poll.question}</p>}
                          </div>
                        ))
                      )}
                      <div ref={fsChatEndRef} />
                    </div>
                    <form onSubmit={handleSendChat} className="flex items-center gap-1.5 border-t border-white/10 p-2.5">
                      <input
                        type="text"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        placeholder="Mesaj yaz..."
                        className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!chatText.trim()}
                        className="cursor-pointer rounded-xl bg-emerald-400 p-2 text-black hover:opacity-90 disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
          {micPermission !== 'granted' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                  <Mic className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-emerald-200">
                    {micPermission === 'denied'
                      ? 'Mikrofon İzni Engelli'
                      : 'Dinleyici Modundasın'}
                  </p>
                  <p className="text-[11px] text-white/60">
                    Konuşmak için butona basıp mikrofon izni ver
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={micPermission === 'pending'}
                onClick={() => enableMicrophone()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Mic className="h-3.5 w-3.5" />
                {micPermission === 'pending' ? 'İzin Bekleniyor...' : 'Mikrofonu Aç'}
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Participants Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {participants.map((p) => {
              const isCardHost = p.peerId === hostPeerId;
              const tone =
                Number.isInteger(p.avatarTone) && AVATAR_TONES[p.avatarTone]
                  ? AVATAR_TONES[p.avatarTone]
                  : toneForId(p.peerId);
              const vol = peerVolumes[p.peerId] ?? 100;
              return (
                <div
                  key={p.peerId}
                  className={`relative flex flex-col items-center rounded-3xl border bg-[#0e1018]/90 p-4 text-center transition-all ${
                    p.speaking
                      ? 'border-emerald-400 shadow-[0_0_28px_rgba(16,185,129,0.28)]'
                      : 'border-white/10'
                  }`}
                >
                  {!p.self && (
                    <button
                      type="button"
                      onClick={() => {
                        setDmTargetId((cur) => (cur === p.peerId ? '' : p.peerId));
                        setMobileTab('chat');
                      }}
                      title={`${p.name} kişisine özel fısıltı gönder`}
                      className={`absolute top-2.5 left-2.5 cursor-pointer rounded-full border p-1 transition-colors ${
                        dmTargetId === p.peerId
                          ? 'border-violet-400 bg-violet-500/30 text-violet-100'
                          : 'border-white/12 bg-white/5 text-white/55 hover:text-white'
                      }`}
                    >
                      <MessageSquare className="h-3 w-3" />
                    </button>
                  )}
                  {isHost && !p.self && (
                    <button
                      type="button"
                      onClick={() => handleKick(p.peerId)}
                      title="Odadan Çıkar"
                      className="absolute top-2.5 right-2.5 cursor-pointer rounded-full border border-rose-400/30 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/25"
                    >
                      <UserX className="h-3 w-3" />
                    </button>
                  )}

                  <div
                    className={`relative flex h-16 w-16 items-center justify-center rounded-2xl border bg-gradient-to-br text-xl font-bold transition-transform ${tone} ${
                      p.speaking ? 'scale-105 ring-2 ring-emerald-400/70 ring-offset-2 ring-offset-[#0e1018]' : ''
                    }`}
                  >
                    {p.avatarPhoto ? (
                      <img
                        src={p.avatarPhoto}
                        alt={p.name}
                        className="h-full w-full rounded-2xl object-cover"
                      />
                    ) : (
                      p.avatarEmoji || (p.name || '?').slice(0, 1).toLocaleUpperCase('tr-TR')
                    )}
                    {isCardHost && (
                      <span
                        title="Oda Kurucusu"
                        className="absolute -top-2 -left-2 flex h-6 w-6 items-center justify-center rounded-full border border-amber-400/50 bg-[#0e1018] text-amber-300"
                      >
                        <Crown className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <p className="mt-3 max-w-full truncate text-xs font-semibold text-white">
                    {p.name} {p.self ? '(Sen)' : ''}
                  </p>
                  {p.badge && (
                    <span
                      style={{
                        borderColor: `${p.badgeColor || '#f59e0b'}66`,
                        backgroundColor: `${p.badgeColor || '#f59e0b'}26`,
                      }}
                      className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold text-white"
                    >
                      {p.badgeLogo?.startsWith('data:image/') ? (
                        <img src={p.badgeLogo} alt="" className="h-3 w-3 shrink-0 rounded-sm object-cover" />
                      ) : (
                        <span>{p.badgeLogo || '✦'}</span>
                      )}
                      <span className="truncate">{p.badge}</span>
                    </span>
                  )}

                  <div className="mt-1.5 flex items-center gap-1.5">
                    {!p.hasMic ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-white/55">
                        <Headphones className="h-3 w-3" />
                      </span>
                    ) : p.muted ? (
                      <span className="inline-flex items-center rounded-full bg-rose-500/15 p-1 text-rose-300">
                        <MicOff className="h-3 w-3" />
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center rounded-full p-1 ${
                          p.speaking
                            ? 'bg-emerald-500/25 text-emerald-300'
                            : 'bg-white/5 text-white/60'
                        }`}
                      >
                        <Mic className="h-3 w-3" />
                      </span>
                    )}
                    {p.deafened && (
                      <span className="inline-flex items-center rounded-full bg-rose-500/15 p-1 text-rose-300">
                        <VolumeX className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  {!p.self && peerConnStates[p.peerId] && peerConnStates[p.peerId] !== 'connected' && (
                    <span className="mt-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-200">
                      {peerConnStates[p.peerId] === 'failed'
                        ? 'Ses yeniden deneniyor...'
                        : peerConnStates[p.peerId] === 'reconnecting'
                          ? 'Bağlantı yenileniyor...'
                          : 'Ses bağlanıyor...'}
                    </span>
                  )}

                  {!p.self && (
                    <div className="mt-3 flex w-full flex-col gap-1">
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setPeerVolumes((prev) => {
                              const cur = prev[p.peerId] ?? 100;
                              const next = cur < 100 ? 100 : cur === 100 ? 180 : cur < 250 ? 250 : 100;
                              return { ...prev, [p.peerId]: next };
                            })
                          }
                          title={
                            vol > 100
                              ? `Ses yükseltme aktif (${vol}%) — sıfırlamak/arttırmak için tıkla`
                              : 'Sesi %100 üstüne çıkar'
                          }
                          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                            vol > 100
                              ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                              : 'border-white/10 bg-white/5 text-white/70 hover:text-white'
                          }`}
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>{vol > 100 ? 'Yükseltildi' : 'Ses'}</span>
                        </button>
                        <span
                          className={`font-mono text-[10px] font-semibold ${
                            vol > 100 ? 'text-amber-300' : 'text-white/60'
                          }`}
                        >
                          {vol}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={250}
                        value={vol}
                        onPointerDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          setPeerVolumes((prev) => ({
                            ...prev,
                            [p.peerId]: Number(e.target.value),
                          }))
                        }
                        className={`h-6 w-full touch-none cursor-pointer ${
                          vol > 100 ? 'accent-amber-400' : 'accent-emerald-400'
                        }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Chat Panel */}
        <aside
          className={`flex min-h-0 flex-col border-l border-white/10 bg-[#0a0c13]/80 lg:col-span-5 ${
            mobileTab === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-white/85">
              <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
              <span>Anlık Sohbet</span>
            </div>
            <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-white/45">
              Kayıtsız · Anlık
            </span>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-white/35">
                <MessageSquare className="h-7 w-7 opacity-40" />
                <span className="text-xs">Mesajlar sadece odadakilere gider</span>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.self ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 flex items-center gap-1.5 px-1 text-[10px] text-white/45">
                    {m.isDm && (
                      <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-violet-200">
                        {m.self ? `Fısıltı → ${m.dmToName || 'Kişi'}` : 'Özel Fısıltı'}
                      </span>
                    )}
                    <span>
                      {m.author} ·{' '}
                      {new Date(m.ts).toLocaleTimeString('tr-TR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                  <div
                    className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-xs ${
                      m.isReaction
                        ? 'bg-transparent px-1 py-0 text-2xl'
                        : m.isDm
                          ? 'border border-violet-400/40 bg-violet-500/20 text-violet-100'
                          : m.self
                            ? 'bg-emerald-500/20 text-emerald-100'
                            : 'border border-white/10 bg-white/5 text-white/90'
                    }`}
                  >
                    {m.poll && (() => {
                      const votes = m.poll.votes || {};
                      const totalVotes = Object.keys(votes).length;
                      const myVote = votes[peerId];
                      return (
                        <div className="min-w-[200px] space-y-2 py-0.5">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                            <BarChart3 className="h-3.5 w-3.5 text-amber-300" />
                            <span>{m.poll.question}</span>
                          </div>
                          <div className="space-y-1.5">
                            {m.poll.options.map((opt, idx) => {
                              const count = Object.values(votes).filter((v) => v === idx).length;
                              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                              const chosen = myVote === idx;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => handleVotePoll(m.poll.id, idx)}
                                  className={`relative w-full cursor-pointer overflow-hidden rounded-xl border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                                    chosen
                                      ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                                      : 'border-white/12 bg-black/35 text-white/85 hover:bg-white/10'
                                  }`}
                                >
                                  <span
                                    style={{ width: `${pct}%` }}
                                    className="pointer-events-none absolute inset-y-0 left-0 bg-emerald-400/20 transition-all"
                                  />
                                  <span className="relative flex items-center justify-between gap-2">
                                    <span className="font-medium">{opt}</span>
                                    <span className="font-mono text-[10px] text-white/65">
                                      {count} ({pct}%)
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="text-[10px] text-white/45">{totalVotes} oy</div>
                        </div>
                      );
                    })()}
                    {m.file && (
                      <div className="mb-1">
                        {m.file.mime?.startsWith('image/') ? (
                          <button
                            type="button"
                            onClick={() => setPreviewMedia(m.file)}
                            className="block cursor-pointer overflow-hidden rounded-xl border border-white/15 transition-opacity hover:opacity-90"
                            title="Ön izlemeyi aç"
                          >
                            <img
                              src={m.file.dataUrl}
                              alt={m.file.name || 'Fotoğraf'}
                              className="max-h-52 w-auto rounded-xl object-contain"
                            />
                          </button>
                        ) : m.file.mime?.startsWith('video/') ? (
                          <button
                            type="button"
                            onClick={() => setPreviewMedia(m.file)}
                            className="group relative block cursor-pointer overflow-hidden rounded-xl border border-white/15 bg-black/50"
                            title="Videoyu ön izle"
                          >
                            <video
                              src={m.file.dataUrl}
                              muted
                              playsInline
                              className="max-h-52 w-auto rounded-xl object-contain"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-[11px] font-semibold text-white">
                              ▶ Ön İzle
                            </span>
                          </button>
                        ) : (
                          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white">
                            <div className="flex min-w-0 items-center gap-2">
                              <FileDown className="h-4 w-4 shrink-0 text-emerald-300" />
                              <div className="min-w-0">
                                <div className="truncate font-medium">{m.file.name}</div>
                                <div className="text-[10px] text-white/50">
                                  {formatBytes(m.file.size)}
                                </div>
                              </div>
                            </div>
                            <a
                              href={m.file.dataUrl}
                              download={m.file.name || 'dosya'}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-400 px-2.5 py-1 text-[11px] font-semibold text-black hover:opacity-90"
                            >
                              <Download className="h-3 w-3" />
                              <span>İndir</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                    {m.text ? renderMessageWithLinks(m.text) : null}
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="relative border-t border-white/10 p-3">
            {showPollModal && (
              <form
                onSubmit={handleCreatePoll}
                className="mb-2.5 space-y-2 rounded-2xl border border-amber-400/30 bg-[#10131e] p-3"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-amber-200">
                  <span className="inline-flex items-center gap-1.5">
                    <BarChart3 className="h-3.5 w-3.5" />
                    Hızlı Anket Oluştur
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPollModal(false)}
                    className="cursor-pointer text-white/50 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={80}
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(e.target.value)}
                  placeholder="Soru (ör. Hangi oyun?)"
                  className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-1.5 text-xs text-white placeholder-white/35"
                />
                <div className="space-y-1.5">
                  {pollOptions.map((opt, idx) => (
                    <input
                      key={idx}
                      type="text"
                      maxLength={40}
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      placeholder={`Seçenek ${idx + 1}`}
                      className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-1.5 text-[11px] text-white placeholder-white/35"
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  {pollOptions.length < 4 ? (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => [...prev, ''])}
                      className="cursor-pointer rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[10px] text-white/75 hover:text-white"
                    >
                      + Seçenek Ekle
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-black"
                  >
                    Anketi Başlat
                  </button>
                </div>
              </form>
            )}

            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                {['👍', '🔥', '😂', '👏', '❤️'].map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => sendReaction(em)}
                    className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-2 py-1 text-sm transition-transform hover:scale-110 hover:bg-white/10"
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {peers.length > 0 && (
                  <select
                    value={dmTargetId}
                    onChange={(e) => setDmTargetId(e.target.value)}
                    title="Kime gönderilsin"
                    className={`max-w-[125px] cursor-pointer truncate rounded-xl border px-2 py-1 text-[10px] font-semibold ${
                      dmTargetId
                        ? 'border-violet-400/50 bg-violet-500/20 text-violet-200'
                        : 'border-white/12 bg-white/5 text-white/75'
                    }`}
                  >
                    <option value="">Herkese</option>
                    {peers.map((p) => (
                      <option key={p.peerId} value={p.peerId}>
                        Fısıltı: {p.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setShowPollModal((v) => !v)}
                  title="Hızlı Anket Oluştur"
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-[10px] font-semibold ${
                    showPollModal
                      ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                      : 'border-white/12 bg-white/5 text-white/75 hover:text-white'
                  }`}
                >
                  <BarChart3 className="h-3 w-3" />
                  <span>Anket</span>
                </button>
              </div>
            </div>
            <form onSubmit={handleSendChat} className="relative flex gap-2">
              <input
                ref={mediaInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={(e) => {
                  setAttachMenuOpen(false);
                  handleFileAttach(e);
                }}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                onChange={(e) => {
                  setAttachMenuOpen(false);
                  handleFileAttach(e);
                }}
                className="hidden"
              />

              {attachMenuOpen && (
                <div className="absolute bottom-full left-0 z-30 mb-2 flex flex-col gap-1.5 rounded-2xl border border-white/15 bg-[#121520]/95 p-2 shadow-2xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      mediaInputRef.current?.click();
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ImageIcon className="h-4 w-4 text-emerald-400" />
                    <span>Fotoğraf / Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10"
                  >
                    <FileDown className="h-4 w-4 text-sky-400" />
                    <span>Dosya Gönder</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={sendingFile}
                onClick={() => setAttachMenuOpen((v) => !v)}
                title="Fotoğraf, video veya dosya gönder"
                aria-label="Dosya veya fotoğraf ekle"
                className={`flex shrink-0 cursor-pointer items-center justify-center rounded-xl border px-3 transition-colors disabled:opacity-45 ${
                  attachMenuOpen
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Paperclip className="h-3.5 w-3.5" />
              </button>
              <input
                type="text"
                maxLength={500}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={
                  dmTargetId
                    ? `Özel fısıltı (${peers.find((p) => p.peerId === dmTargetId)?.name || 'Kişi'})...`
                    : 'Mesaj veya link yaz...'
                }
                className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/40 px-3.5 py-2 text-xs text-white placeholder-white/35 focus:border-emerald-400/60 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Gönder"
                className="flex shrink-0 cursor-pointer items-center justify-center rounded-xl bg-emerald-400 px-3.5 text-black hover:opacity-90"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </aside>

        {/* Audio & Room Settings Drawer */}
        {showAudioPanel && (
          <div className="absolute right-3 bottom-3 z-30 flex max-h-[calc(100%-1rem)] w-[calc(100%-1.5rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0e1018]/95 p-4 shadow-2xl backdrop-blur-2xl sm:p-5">
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Settings2 className="h-4 w-4 text-emerald-400" />
                <span>Ses &amp; Mikrofon Ayarları</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAudioPanel(false)}
                aria-label="Ayarları Kapat"
                className="cursor-pointer rounded-full bg-white/10 p-1.5 text-white/80 hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
              {/* Live VU Meter */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-white/70">
                  <span>Canlı Mikrofon Seviyesi</span>
                  <span className="font-mono">{micLevel}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${micLevel}%` }}
                    className={`h-full rounded-full transition-all duration-75 ${
                      micLevel > 75
                        ? 'bg-rose-400'
                        : micLevel > 40
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                  />
                </div>
              </div>

              {/* Mic Gain */}
              <div>
                <div className="flex justify-between text-[11px] text-white/70">
                  <span>Mikrofon Kazancı</span>
                  <span className="font-mono">{micGainPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={micGainPct}
                  onChange={(e) => setMicGainPct(Number(e.target.value))}
                  className="mt-1 h-5 w-full touch-none cursor-pointer accent-emerald-400"
                />
              </div>

              {/* Noise Reduction Intensity */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-white/70">
                  <span>Gürültü Azaltma Yoğunluğu</span>
                  <span className="font-mono">
                    {!noiseSuppression || noiseReductionLevel === 0 ? 'Kapalı' : `${noiseReductionLevel}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={noiseSuppression ? noiseReductionLevel : 0}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setNoiseReductionLevel(val);
                    if (val > 0 && !noiseSuppression) toggleNoiseSuppression();
                  }}
                  className="mt-1 h-5 w-full touch-none cursor-pointer accent-emerald-400"
                />
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {[
                    { label: 'Hafif', val: 35 },
                    { label: 'Dengeli', val: 65 },
                    { label: 'Güçlü', val: 95 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setNoiseReductionLevel(p.val);
                        if (!noiseSuppression) toggleNoiseSuppression();
                      }}
                      className={`cursor-pointer rounded-lg border py-1 text-[10px] font-semibold transition-colors ${
                        noiseSuppression && noiseReductionLevel === p.val
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
                      }`}
                    >
                      {p.label} ({p.val}%)
                    </button>
                  ))}
                </div>
              </div>

              {/* Master Output Volume */}
              <div>
                <div className="flex justify-between text-[11px] text-white/70">
                  <span>Genel Çıkış Sesi</span>
                  <span className="font-mono">{masterVolPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={masterVolPct}
                  onChange={(e) => setMasterVolPct(Number(e.target.value))}
                  className="mt-1 h-5 w-full touch-none cursor-pointer accent-sky-400"
                />
              </div>

              {/* Push-to-Talk Keybinding */}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-white/80">
                  <Keyboard className="h-3.5 w-3.5 text-amber-300" />
                  Bas-Konuş Tuşu
                </span>
                <button
                  type="button"
                  onClick={() => setBindingPttKey(true)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                    bindingPttKey
                      ? 'border-amber-400 bg-amber-400 text-black'
                      : 'border-white/15 bg-black/40 text-amber-200 hover:border-amber-400/50'
                  }`}
                >
                  {bindingPttKey ? 'Tuşa bas...' : pttKey.label}
                </button>
              </div>

              {/* Audio Toggles */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={toggleNoiseSuppression}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-medium ${
                    noiseSuppression
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-white/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Gürültü Azalt
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleEchoCancellation}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-medium ${
                    echoCancellation
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-white/60'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <AudioWaveform className="h-3.5 w-3.5" />
                    Yankı Önle
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleAutoGain}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-medium ${
                    autoGainControl
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-white/60'
                  }`}
                >
                  <span>Oto Denge</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSoundFx((v) => !v)}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-medium ${
                    soundFx
                      ? 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                      : 'border-white/10 bg-white/5 text-white/60'
                  }`}
                >
                  <span>Giriş Sesi</span>
                </button>
              </div>

              {audioDevices.length > 0 && (
                <div>
                  <span className="block text-[11px] text-white/70">Mikrofon Cihazı</span>
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => {
                      setSelectedDeviceId(e.target.value);
                      enableMicrophone(e.target.value);
                    }}
                    className="mt-1 w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-[11px] text-white"
                  >
                    {audioDevices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Mikrofon ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Floating Popup / Overlay Customization */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-sky-300">
                    Yüzen Popup & Görünüm
                  </span>
                  <button
                    type="button"
                    onClick={togglePipOverlay}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                      pipOpen
                        ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                        : 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                    }`}
                  >
                    <PictureInPicture2 className="h-3 w-3" />
                    {pipOpen ? 'Popup Kapat' : 'Üstte Tut (PiP)'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-1.5">
                  <span className="text-[11px] text-white/80">Site İçi Mini Popup</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !inAppPopupEnabled;
                      setInAppPopupEnabled(next);
                      if (next) setInAppPopupDismissed(false);
                    }}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[10px] font-semibold ${
                      inAppPopupEnabled && !inAppPopupDismissed
                        ? 'bg-emerald-500/25 text-emerald-200'
                        : 'bg-white/10 text-white/60'
                    }`}
                  >
                    {inAppPopupEnabled && !inAppPopupDismissed ? 'Açık' : 'Kapalı / Aç'}
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'top-left', label: 'Sol Üst' },
                    { id: 'top-right', label: 'Sağ Üst' },
                    { id: 'bottom-left', label: 'Sol Alt' },
                    { id: 'bottom-right', label: 'Sağ Alt' },
                  ].map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setOverlayPosition(pos.id)}
                      className={`cursor-pointer rounded-lg border py-1 text-[10px] font-medium ${
                        overlayPosition === pos.id
                          ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                          : 'border-white/10 bg-white/5 text-white/60'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'speaking', label: 'Konuşan' },
                    { id: 'all', label: 'Herkes' },
                    { id: 'compact', label: 'Kompakt' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setOverlayMode(m.id)}
                      className={`cursor-pointer rounded-lg border py-1 text-[10px] font-medium ${
                        overlayMode === m.id
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/10 bg-white/5 text-white/60'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {isHost && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-amber-300">
                      Oda Kurucusu
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleLock}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                        roomLocked
                          ? 'border-rose-400/45 bg-rose-500/15 text-rose-200'
                          : 'border-white/15 bg-white/5 text-white/70'
                      }`}
                    >
                      {roomLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      {roomLocked ? 'Kilidi Aç' : 'Odayı Kilitle'}
                    </button>
                  </div>
                  {hasPasscode && (
                    <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5">
                      <div className="min-w-0 flex items-center gap-1.5 text-[11px]">
                        <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span className="text-white/70">Şifre:</span>
                        <span className="truncate font-mono font-semibold text-amber-200">
                          {roomPasscode || '••••'}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {roomPasscode && (
                          <button
                            type="button"
                            onClick={handleCopyPasscode}
                            title="Şifreyi kopyala"
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-black/30 px-2 py-1 text-[10px] text-white/80 hover:text-white"
                          >
                            {copiedPass ? (
                              <Check className="h-3 w-3 text-emerald-300" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSavePasscode('')}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25"
                        >
                          <X className="h-3 w-3" />
                          Şifreyi Kaldır
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={32}
                      value={newPasscode}
                      onChange={(e) => setNewPasscode(e.target.value)}
                      placeholder={hasPasscode ? 'Yeni şifre belirle' : 'Oda şifresi koy'}
                      className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/40 px-3 py-1.5 text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleSavePasscode()}
                      className="cursor-pointer rounded-xl bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-black"
                    >
                      Kaydet
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Control Dock */}
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#0c0e16]/95 px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6 sm:py-2.5">
        <div className="hidden items-center gap-2 sm:flex">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              effectiveMicLive
                ? selfSpeaking
                  ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]'
                  : 'bg-emerald-500/60'
                : 'bg-white/25'
            }`}
          />
          <span className="max-w-[120px] truncate text-xs font-medium text-white/80">
            {name.trim() || 'Misafir'}
          </span>
        </div>

        <div className="mx-auto grid w-full max-w-sm grid-cols-4 gap-1.5 sm:mx-0 sm:flex sm:w-auto sm:max-w-none sm:flex-nowrap sm:items-center sm:justify-center sm:gap-2">
          {micPermission !== 'granted' ? (
            <button
              type="button"
              disabled={micPermission === 'pending'}
              onClick={() => {
                setListenOnlyMode(false);
                setMuted(false);
                enableMicrophone();
              }}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-2.5 text-xs font-semibold text-emerald-200 transition-all hover:bg-emerald-500/30 sm:gap-2 sm:px-4"
            >
              <Mic className="h-4 w-4" />
              <span className="hidden sm:inline">Mikrofon İzni Ver</span>
              <span className="sr-only sm:hidden">Mikrofon</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              title={muted ? 'Mikrofonu Aç' : 'Mikrofonu Sustur'}
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-4 ${
                effectiveMicLive
                  ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                  : 'border-rose-400/45 bg-rose-500/20 text-rose-200'
              }`}
            >
              {effectiveMicLive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              <span className="hidden sm:inline">
                {pushToTalk ? (pttDown ? 'Konuşuyor' : pttKey.label) : muted ? 'Sessiz' : 'Açık'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDeafened((v) => !v)}
            title={deafened ? 'Sesi Aç' : 'Sağırlaştır'}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
              deafened
                ? 'border-rose-400/45 bg-rose-500/20 text-rose-200'
                : 'border-white/12 bg-white/5 text-white/80 hover:bg-white/10'
            }`}
          >
            {deafened ? <HeadphoneOff className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setPushToTalk((v) => !v)}
            title={`Bas-Konuş (${pttKey.label})`}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
              pushToTalk
                ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            <Radio className="h-4 w-4" />
            <span className="hidden md:inline">Bas-Konuş ({pttKey.label})</span>
          </button>

          <button
            type="button"
            onClick={toggleNoiseSuppression}
            title="Gürültü Azaltma"
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
              noiseSuppression
                ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden md:inline">Gürültü</span>
          </button>

          <button
            type="button"
            onClick={startScreenShare}
            title={screenSharing ? 'Ekran Paylaşımını Durdur' : 'Ekran Paylaş'}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
              screenSharing
                ? 'border-sky-400/55 bg-sky-500/25 text-sky-100'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            {screenSharing ? <MonitorOff className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
            <span className="hidden md:inline">{screenSharing ? 'Durdur' : 'Ekran'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowSoundboard((v) => !v);
              setShowMusicPlayer(false);
            }}
            title="Ses Tahtası (Soundboard)"
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
              showSoundboard
                ? 'border-amber-400/55 bg-amber-500/25 text-amber-100'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            <Music2 className="h-4 w-4" />
            <span className="hidden md:inline">Efekt</span>
          </button>

          {voiceControls.musicEnabled !== false && (
            <button
              type="button"
              onClick={() => {
                setShowMusicPlayer((v) => !v);
                setShowSoundboard(false);
              }}
              title="Oda Müzik Çaları"
              className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
                showMusicPlayer || musicPlaying || musicTabBroadcasting
                  ? 'border-emerald-400/55 bg-emerald-500/25 text-emerald-100'
                  : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              <Disc3 className={`h-4 w-4 ${musicPlaying ? 'animate-spin' : ''}`} />
              <span className="hidden md:inline">Müzik</span>
            </button>
          )}

          <button
            type="button"
            onClick={togglePipOverlay}
            title={pipOpen ? 'Yüzen Popup Penceresini Kapat' : 'Yüzen Popup (Üstte Tut) Aç'}
            className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-2.5 text-xs font-semibold transition-all sm:px-3.5 ${
              pipOpen
                ? 'border-amber-400/55 bg-amber-500/25 text-amber-100'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            <PictureInPicture2 className="h-4 w-4" />
            <span className="hidden md:inline">{pipOpen ? 'Popup Kapat' : 'Popup'}</span>
          </button>
        </div>

        {/* Conditional Room Music <audio> element:
            - Host mounts it for audius/local/url (and pipes audius/local into WebRTC so mobile background peers hear it like voice!)
            - Peers only mount it for external non-WebRTC URLs */}
        {musicTrack &&
          musicTrack.source !== 'youtube' &&
          (musicOwnerPeerId === peerId || (musicTrack.source !== 'audius' && musicTrack.source !== 'local')) && (
          <audio
            key={musicTrack.id}
            ref={musicAudioRef}
            autoPlay
            playsInline
            onLoadedMetadata={(e) => {
              const d = Number(e.currentTarget.duration);
              if (Number.isFinite(d) && d > 0) setMusicDuration(d);
            }}
            onCanPlay={(e) => {
              const cur = musicSyncRef.current;
              if (!cur?.track || !cur.playing) return;
              const anchor = musicAnchorRef.current;
              const elapsed = anchor.updatedAt ? Math.max(0, (Date.now() - anchor.updatedAt) / 1000) : 0;
              const expectedPos = Math.max(0, (anchor.position || 0) + elapsed);
              if (Math.abs((e.currentTarget.currentTime || 0) - expectedPos) > 1.8) {
                try {
                  e.currentTarget.currentTime = expectedPos;
                } catch {
                  // ignore
                }
              }
              e.currentTarget.play().catch(() => {});
            }}
            onTimeUpdate={(e) => {
              setMusicPosition(Number(e.currentTarget.currentTime) || 0);
            }}
            onPause={(e) => {
              if (typeof document !== 'undefined' && document.hidden && musicSyncRef.current?.playing) {
                const el = e.currentTarget;
                window.setTimeout(() => {
                  if (musicSyncRef.current?.playing && el?.paused) {
                    el.play().catch(() => {});
                  }
                }, 120);
              }
            }}
            onEnded={() => {
              if (musicOwnerPeerId === peerId) {
                playNextInQueue();
              }
            }}
            onError={() => {
              setMusicError('Bu ses kaynağı tarayıcıda açılamadı. Başka bir parça veya Sekme Sesi Yayını deneyin.');
            }}
          />
        )}

        {/* Mini-Player Bar when drawer is closed and a track is active */}
        {!showMusicPlayer && musicTrack && (
          <div className="fixed right-3 bottom-28 z-30 flex w-[calc(100%-1.5rem)] max-w-xs items-center gap-1.5 rounded-2xl border border-emerald-400/30 bg-[#0e1018]/95 px-3 py-2 shadow-2xl backdrop-blur-2xl sm:right-6 sm:bottom-16">
            <button
              type="button"
              onClick={() => setShowMusicPlayer(true)}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
            >
              <Disc3 className={`h-4 w-4 shrink-0 text-emerald-300 ${musicPlaying ? 'animate-spin' : ''}`} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{musicTrack.title}</p>
                <p className="truncate text-[10px] text-white/50">{musicTrack.artist}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={playPrevTrack}
              title="Önceki Şarkı"
              className="cursor-pointer rounded-xl border border-white/12 bg-white/5 p-1.5 text-white/75 hover:bg-white/10"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleMusicPlayPause}
              title={musicPlaying ? 'Duraklat' : 'Oynat'}
              className="cursor-pointer rounded-xl border border-emerald-400/35 bg-emerald-500/20 p-1.5 text-emerald-100 hover:bg-emerald-500/30"
            >
              {musicPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={playNextInQueue}
              title="Sonraki Şarkı"
              className="cursor-pointer rounded-xl border border-white/12 bg-white/5 p-1.5 text-white/75 hover:bg-white/10"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* BitChord-style Room Music Drawer (kept mounted off-screen when closed so YouTube IFrame never stops on X) */}
        {(showMusicPlayer || musicTrack) && (
          <div
            className={
              showMusicPlayer
                ? 'fixed right-3 bottom-28 z-40 flex max-h-[72vh] w-[calc(100%-1.5rem)] max-w-sm flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0e1018]/95 shadow-2xl backdrop-blur-2xl sm:right-6 sm:bottom-16 sm:max-h-[78vh]'
                : 'pointer-events-none fixed right-2 bottom-2 -z-10 h-10 w-10 overflow-hidden opacity-[0.01]'
            }
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-200">
                <Disc3 className={`h-4 w-4 ${musicPlaying ? 'animate-spin' : ''}`} />
                Kora Müzik
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleListenOnlyMode}
                  title="Mobilde mikrofonu geçici kapatıp müziği kristal net Medya Sesine alır"
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-all sm:hidden ${
                    listenOnlyMode
                      ? 'border-sky-400/55 bg-sky-500/25 text-sky-100'
                      : 'border-white/15 bg-white/5 text-white/80'
                  }`}
                >
                  <Headphones className="h-3 w-3" />
                  {listenOnlyMode ? 'Medya Açık' : 'Medya Modu'}
                </button>
                <input
                  ref={musicFileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleMusicFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => musicFileInputRef.current?.click()}
                  title="Cihazdan MP3 / Ses Yükle (Max 12 MB)"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/10"
                >
                  <Upload className="h-3 w-3" />
                  MP3
                </button>
                <button
                  type="button"
                  onClick={toggleTabAudioBroadcast}
                  title="PC Sekme Sesini Odaya Yayınla (Açanda Adblocker varsa herkes reklamsız dinler)"
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-all ${
                    musicTabBroadcasting
                      ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-100'
                      : 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  }`}
                >
                  <Radio className="h-3 w-3" />
                  {musicTabBroadcasting ? 'Yayında' : 'Sekme Sesi'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMusicPlayer(false)}
                  className="cursor-pointer rounded-lg p-1 text-white/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {/* Search or Paste URL */}
              <form onSubmit={handleMusicSubmit} className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    value={musicQuery}
                    onChange={(e) => setMusicQuery(e.target.value)}
                    placeholder="Şarkı ara veya YouTube / MP3 linki..."
                    className="w-full rounded-xl border border-white/12 bg-black/40 py-2 pr-2.5 pl-8 text-xs text-white placeholder:text-white/35 focus:border-emerald-400/50 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={musicSearching}
                  className="cursor-pointer rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-50"
                >
                  {musicSearching ? '...' : parseYouTubeId(musicQuery) || /^https?:\/\//i.test(musicQuery.trim()) ? 'Ekle' : 'Ara'}
                </button>
              </form>

              {musicError && (
                <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                  {musicError}
                </div>
              )}

              {musicTabBroadcasting && (
                <div className="flex items-center justify-between rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-[11px] text-emerald-100">
                  <span>PC sekme sesi WebRTC üzerinden odaya yayınlanıyor.</span>
                  <button
                    type="button"
                    onClick={stopTabAudioBroadcast}
                    className="cursor-pointer rounded-lg border border-rose-400/40 bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-100"
                  >
                    Durdur
                  </button>
                </div>
              )}

              {/* Active Track Card */}
              {musicTrack && (
                <div className="space-y-2.5 rounded-2xl border border-white/12 bg-white/[0.04] p-3">
                  <div className="flex items-center gap-3">
                    {musicTrack.thumbnail ? (
                      <img
                        src={musicTrack.thumbnail}
                        alt={musicTrack.title}
                        className="h-12 w-12 shrink-0 rounded-xl border border-white/10 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-200">
                        <Disc3 className={`h-6 w-6 ${musicPlaying ? 'animate-spin' : ''}`} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{musicTrack.title}</p>
                      <p className="truncate text-[11px] text-white/55">{musicTrack.artist}</p>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px]">
                        <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">
                          {musicTrack.source === 'audius'
                            ? 'Audius Reklamsız'
                            : musicTrack.source === 'youtube'
                              ? 'YouTube Senkron'
                              : musicTrack.source === 'local'
                                ? 'Yerel MP3'
                                : 'Ses Akışı'}
                        </span>
                        {musicOwnerName && <span className="truncate text-white/40">Açan: {musicOwnerName}</span>}
                      </div>
                    </div>
                  </div>

                  {musicTrack.source === 'youtube' && ytMountVideoId && (
                    <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                      <iframe
                        ref={ytIframeRef}
                        title={musicTrack.title}
                        src={`https://www.youtube-nocookie.com/embed/${ytMountVideoId}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&origin=${typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : ''}`}
                        allow="autoplay; encrypted-media"
                        onLoad={() => {
                          ytReadyRef.current = true;
                          ytLoadedVideoIdRef.current = ytMountVideoId;
                          const win = ytIframeRef.current?.contentWindow;
                          if (win) {
                            win.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
                          }
                          window.setTimeout(() => syncYouTubeIframe(), 250);
                          window.setTimeout(() => syncYouTubeIframe(), 800);
                        }}
                        className="h-32 w-full border-0"
                      />
                    </div>
                  )}

                  {/* Seek Bar */}
                  <div className="space-y-1">
                    <input
                      type="range"
                      min={0}
                      max={Math.max(1, Math.round(musicDuration || musicTrack.durationSec || 240))}
                      value={Math.min(
                        Math.round(musicPosition || 0),
                        Math.max(1, Math.round(musicDuration || musicTrack.durationSec || 240))
                      )}
                      onChange={(e) => seekMusicTo(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer accent-emerald-400"
                    />
                    <div className="flex justify-between text-[10px] text-white/45 tabular-nums">
                      <span>{formatElapsed(musicPosition)}</span>
                      <span>{musicDuration || musicTrack.durationSec ? formatElapsed(musicDuration || musicTrack.durationSec) : '--:--'}</span>
                    </div>
                  </div>

                  {/* Playback Controls */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={playPrevTrack}
                        title="Önceki Şarkı"
                        className="cursor-pointer rounded-xl border border-white/10 bg-white/5 p-1.5 text-white/75 hover:bg-white/10"
                      >
                        <SkipBack className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={toggleMusicPlayPause}
                        title={musicPlaying ? 'Duraklat' : 'Oynat'}
                        className="cursor-pointer rounded-xl border border-emerald-400/45 bg-emerald-500/25 p-2 text-emerald-100 hover:bg-emerald-500/35"
                      >
                        {musicPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={playNextInQueue}
                        title="Sonraki Şarkı"
                        className="cursor-pointer rounded-xl border border-white/10 bg-white/5 p-1.5 text-white/75 hover:bg-white/10"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMusicShuffle((s) => !s)}
                        title={musicShuffle ? 'Karışık Çalma Açık' : 'Karışık Çalma Kapalı'}
                        className={`cursor-pointer rounded-xl border p-1.5 transition-all ${
                          musicShuffle
                            ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                            : 'border-white/10 bg-white/5 text-white/60 hover:text-white'
                        }`}
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => broadcastMusicSync(null, [], false, 0)}
                        title="Müziği Durdur"
                        className="cursor-pointer rounded-xl border border-rose-400/25 bg-rose-500/10 p-1.5 text-rose-200 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Independent Music Volume */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMusicMuted((m) => !m)}
                        title={musicMuted ? 'Müzik Sesini Aç' : 'Müziği Sustur'}
                        className="cursor-pointer text-white/65 hover:text-white"
                      >
                        {musicMuted || musicVolumePct === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={musicMuted ? 0 : musicVolumePct}
                        onChange={(e) => {
                          setMusicMuted(false);
                          setMusicVolumePct(Number(e.target.value));
                        }}
                        className="h-1 w-14 cursor-pointer accent-emerald-400"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setMusicAutoContinue((v) => !v)}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-0.5 font-semibold transition-all ${
                        musicAutoContinue
                          ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/10 bg-white/5 text-white/50'
                      }`}
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      Benzer Şarkıyla Devam: {musicAutoContinue ? 'Açık' : 'Kapalı'}
                    </button>
                    {musicShuffle && <span className="text-emerald-300/80">Karışık Aktif</span>}
                  </div>
                </div>
              )}

              {/* Queue */}
              {musicQueue.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/65">
                    <ListMusic className="h-3.5 w-3.5" />
                    Sıradaki ({musicQueue.length})
                  </div>
                  <div className="space-y-1">
                    {musicQueue.map((item, idx) => (
                      <div
                        key={`${item.id}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px]"
                      >
                        <span className="min-w-0 flex-1 truncate text-white/80">
                          {idx + 1}. {item.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeFromMusicQueue(idx)}
                          className="cursor-pointer text-rose-300/75 hover:text-rose-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search Results */}
              {(musicSearchResults.audius.length > 0 || musicSearchResults.youtube.length > 0) && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMusicSearchTab('audius')}
                      className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                        musicSearchTab === 'audius'
                          ? 'bg-emerald-500/25 text-emerald-100'
                          : 'bg-white/5 text-white/60 hover:text-white'
                      }`}
                    >
                      Audius Reklamsız ({musicSearchResults.audius.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMusicSearchTab('youtube')}
                      className={`cursor-pointer rounded-xl px-2.5 py-1 text-[11px] font-semibold ${
                        musicSearchTab === 'youtube'
                          ? 'bg-rose-500/25 text-rose-100'
                          : 'bg-white/5 text-white/60 hover:text-white'
                      }`}
                    >
                      YouTube ({musicSearchResults.youtube.length})
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {(musicSearchTab === 'audius' ? musicSearchResults.audius : musicSearchResults.youtube).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2 hover:bg-white/[0.06]"
                      >
                        {item.thumbnail ? (
                          <img src={item.thumbnail} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/50">
                            <Music2 className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-semibold text-white">{item.title}</p>
                          <p className="truncate text-[10px] text-white/50">
                            {item.artist}
                            {item.durationSec ? ` · ${formatElapsed(item.durationSec)}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => playMusicTrack(item)}
                          title="Şimdi Çal"
                          className="cursor-pointer rounded-lg border border-emerald-400/35 bg-emerald-500/20 p-1.5 text-emerald-100 hover:bg-emerald-500/30"
                        >
                          <Play className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => enqueueMusicTrack(item)}
                          title="Sıraya Ekle"
                          className="cursor-pointer rounded-lg border border-white/15 bg-white/5 p-1.5 text-white/75 hover:bg-white/10"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Hidden PiP Canvas & Video elements */}
        <canvas ref={pipCanvasRef} width={480} height={270} className="hidden" />
        <video
          ref={pipVideoRef}
          playsInline
          muted
          className="sr-only pointer-events-none"
        />
        <video ref={pipScreenVideoRef} playsInline muted className="sr-only pointer-events-none" />

        {/* Soundboard Popover */}
        {showSoundboard && (
          <div className="fixed right-3 bottom-16 z-40 w-[calc(100%-1.5rem)] max-w-xs rounded-3xl border border-white/15 bg-[#0e1018]/95 p-4 shadow-2xl backdrop-blur-2xl sm:right-6">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                <Music2 className="h-4 w-4" />
                Ses Tahtası
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={soundFileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleCustomSoundUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => soundFileInputRef.current?.click()}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-semibold text-white/80 hover:bg-white/10"
                >
                  + Ses Ekle
                </button>
                <button
                  type="button"
                  onClick={() => setShowSoundboard(false)}
                  className="cursor-pointer rounded-full p-1 text-white/50 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {activeSoundboardPresets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => triggerSoundboard(s.id, s.dataUrl || '')}
                  className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 py-2.5 text-[11px] font-medium text-white/85 transition-colors hover:border-amber-400/45 hover:bg-amber-500/15"
                >
                  <span className="text-base">{s.emoji || '🔊'}</span>
                  <span className="max-w-full truncate px-1">{s.label}</span>
                </button>
              ))}
            </div>
            {customSounds.length > 0 && (
              <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2">
                {customSounds.map((cs) => (
                  <div key={cs.id} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => triggerSoundboard(cs.id, cs.dataUrl)}
                      className="flex-1 cursor-pointer truncate rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-[11px] font-medium text-white/85 hover:border-emerald-400/45 hover:bg-emerald-500/15"
                    >
                      🎵 {cs.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomSound(cs.id)}
                      className="cursor-pointer rounded-lg border border-white/10 bg-white/5 p-1.5 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="hidden text-[11px] text-white/45 sm:block">
          {noiseSuppression ? 'Gürültü Azaltma Açık' : 'Ham Ses'}
        </div>
      </footer>

      {previewMedia && (
        <div
          onClick={() => setPreviewMedia(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88dvh] w-full max-w-3xl flex-col items-center gap-3"
          >
            <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-white/12 bg-[#0e1018]/90 px-4 py-2.5 text-xs text-white">
              <span className="truncate font-medium">
                {previewMedia.name || 'Medya Ön İzleme'}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={previewMedia.dataUrl}
                  download={previewMedia.name || 'medya'}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-black hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>İndir</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewMedia(null)}
                  className="cursor-pointer rounded-xl border border-white/15 bg-white/5 p-1.5 text-white/75 hover:text-white"
                  aria-label="Kapat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex max-h-[75dvh] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/50 p-2">
              {previewMedia.mime?.startsWith('video/') ? (
                <video
                  src={previewMedia.dataUrl}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[72dvh] max-w-full rounded-xl"
                />
              ) : (
                <img
                  src={previewMedia.dataUrl}
                  alt={previewMedia.name || 'Ön izleme'}
                  className="max-h-[72dvh] max-w-full rounded-xl object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {confirmExitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0e1018]/95 p-6 text-center text-white shadow-2xl">
            <h3 className="text-base font-semibold">Odadan Ayrılmak İstiyor musun?</h3>
            <p className="mt-1.5 text-xs text-white/65">
              Çıkarsan ses bağlantın ve oda sohbeti kapatılır.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="cursor-pointer rounded-2xl border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-white/85 hover:bg-white/10"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExitOpen(false);
                  cleanupRoom(true);
                }}
                className="cursor-pointer rounded-2xl bg-rose-500 py-2.5 text-xs font-semibold text-white hover:bg-rose-600"
              >
                Odadan Ayrıl
              </button>
            </div>
          </div>
        </div>
      )}
      {!embedded && (() => {
        const activeInv = accountState.invites?.find((i) => i.kind !== 'join_approved');
        if (!activeInv) return null;
        return (
          <div className="fixed inset-x-0 top-14 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-[#0d121a]/95 px-4 py-3 text-xs text-white shadow-2xl backdrop-blur-2xl">
            <div className="flex min-w-0 items-center gap-2">
              <PhoneCall className="h-4 w-4 shrink-0 animate-pulse text-emerald-300" />
              <span className="truncate font-semibold text-emerald-200">
                {activeInv.kind === 'join_request'
                  ? `${activeInv.fromName} ses odana katılmak istiyor (${activeInv.roomCode})`
                  : activeInv.kind === 'drop'
                    ? `${activeInv.fromName} Kora Drop odasına davet ediyor (${activeInv.roomCode})`
                    : `${activeInv.fromName} ses odasına davet ediyor (${activeInv.roomCode})`}
              </span>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  if (activeInv.kind === 'join_request') {
                    const res = await accountPost('accept_join_request', {
                      inviteId: activeInv.id,
                      fromNorm: activeInv.fromNorm,
                      roomCode: activeInv.roomCode,
                    });
                    if (res.ok) setAccountState((prev) => ({ ...prev, invites: res.invites || [] }));
                    return;
                  }
                  await accountPost('dismiss_invite', { inviteId: activeInv.id });
                  if (activeInv.kind === 'drop') {
                    window.location.href = `/kora-drop?oda=${activeInv.roomCode}`;
                  } else {
                    cleanupRoom(false);
                    handleJoinRoom(activeInv.roomCode);
                  }
                }}
                className="cursor-pointer rounded-xl bg-emerald-400 px-3 py-1 font-semibold text-black"
              >
                {activeInv.kind === 'join_request' ? 'Odaya Al' : 'Katıl'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await accountPost('dismiss_invite', { inviteId: activeInv.id });
                  if (res.ok) setAccountState((prev) => ({ ...prev, invites: res.invites || [] }));
                }}
                className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 text-white/75"
              >
                Reddet
              </button>
            </div>
          </div>
        );
      })()}
      {!embedded && (
        <AccountDrawer
          open={accountDrawerOpen}
          onClose={() => {
            setAccountDrawerOpen(false);
            setAccountInitialDmFriend(null);
          }}
          accountState={accountState}
          onAccountUpdate={setAccountState}
          initialDmFriend={accountInitialDmFriend}
          currentToolLabel="Kora Ses"
          currentRoomCode={roomCode}
          onInviteFriendToVoice={async (friend) => {
            await accountPost('invite_friend', { targetNorm: friend.norm, roomCode });
          }}
        />
      )}
    </div>
  );
}
