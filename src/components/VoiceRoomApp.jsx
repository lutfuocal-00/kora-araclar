import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Ban,
  Check,
  Copy,
  Crown,
  Download,
  FileDown,
  HeadphoneOff,
  Headphones,
  Image as ImageIcon,
  KeyRound,
  Keyboard,
  Link2,
  Lock,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  Paperclip,
  PhoneOff,
  PictureInPicture2,
  Plus,
  Radio,
  Send,
  Settings2,
  Shield,
  Sliders,
  Sparkles,
  Unlock,
  UserCheck,
  UserX,
  Users,
  Volume2,
  VolumeX,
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
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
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
    window.addEventListener('touchstart', tryPlay, { passive: true });
    window.addEventListener('touchend', tryPlay, { passive: true });
    window.addEventListener('pointerdown', tryPlay, { passive: true });
    return () => {
      tracks.forEach((t) => t.removeEventListener('unmute', tryPlay));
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
  const stateRef = useRef({});

  const effectiveMicLive =
    micPermission === 'granted' && !muted && !deafened && (!pushToTalk || pttDown);

  stateRef.current = {
    inRoom,
    roomCode,
    peerId,
    name: name.trim() || 'Misafir',
    passcodeInput,
    muted: !effectiveMicLive,
    deafened,
    hasMic: micPermission === 'granted',
    speaking: selfSpeaking && effectiveMicLive,
    soundFx,
    mobileTab,
    screenExpanded,
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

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
    const hpFreq = nrFactor > 0 ? 110 + nrFactor * 110 : 10;
    if (hpFilterRef.current) hpFilterRef.current.frequency.value = hpFreq;
    if (hpFilter2Ref.current) hpFilter2Ref.current.frequency.value = hpFreq;
    if (humNotchRef.current) humNotchRef.current.gain.value = nrFactor > 0 ? -18 * nrFactor : 0;
    if (lpFilterRef.current) {
      lpFilterRef.current.frequency.value = nrFactor > 0 ? 12000 - nrFactor * 5500 : 20000;
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = effectiveMicLive ? micGainPct / 100 : 0;
    }
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === 'suspended' && effectiveMicLive) {
      ctx.resume().catch(() => {});
    }
    const rawTrack = rawMicStreamRef.current?.getAudioTracks()?.[0];
    const procTrack = processedStreamRef.current?.getAudioTracks()?.[0];
    if (rawTrack) rawTrack.enabled = effectiveMicLive;
    if (procTrack) procTrack.enabled = effectiveMicLive;

    const isForeground = typeof document === 'undefined' || document.visibilityState === 'visible';
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const dspReady = isForeground && ctx?.state === 'running' && procTrack?.readyState === 'live';
    const customFilterWanted =
      noiseSuppression && noiseReductionLevel > 0 && (!isMobile || noiseReductionLevel !== 65);
    const useDsp = (customFilterWanted || micGainPct !== 100) && dspReady;
    const preferredTrack = useDsp ? procTrack || rawTrack : rawTrack || procTrack;
    if (preferredTrack) {
      Object.values(pcsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio' || !s.track);
        if (sender && sender.track !== preferredTrack) {
          sender.replaceTrack(preferredTrack).catch(() => {});
        }
      });
    }
  }, [effectiveMicLive, micGainPct, noiseSuppression, noiseReductionLevel]);

  syncMicTrackRef.current = () => {
    const rawTrack = rawMicStreamRef.current?.getAudioTracks()?.[0];
    const procTrack = processedStreamRef.current?.getAudioTracks()?.[0];
    const ctx = audioCtxRef.current;
    const isForeground = typeof document === 'undefined' || document.visibilityState === 'visible';
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const dspReady = isForeground && ctx?.state === 'running' && procTrack?.readyState === 'live';
    const customFilterWanted =
      noiseSuppression && noiseReductionLevel > 0 && (!isMobile || noiseReductionLevel !== 65);
    const useDsp = (customFilterWanted || micGainPct !== 100) && dspReady;
    const preferredTrack = useDsp ? procTrack || rawTrack : rawTrack || procTrack;
    if (preferredTrack) {
      Object.values(pcsRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'audio' || !s.track);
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
    setMicLevel(0);
    setSelfSpeaking(false);
    setMicPermission('idle');
  }, []);

  const attachLocalTrackToPeers = useCallback((stream) => {
    const track = stream?.getAudioTracks()?.[0];
    if (!track) return;
    Object.values(pcsRef.current).forEach((pc) => {
      const senders = pc.getSenders();
      const audioSender = senders.find((s) => s.track?.kind === 'audio' || !s.track);
      if (audioSender) {
        audioSender.replaceTrack(track).catch(() => {});
      } else {
        pc.addTrack(track, stream);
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
        const ctx = new AudioCtx({ latencyHint: 'interactive' });
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(raw);
        const nrFactor = opts.noiseSuppression ? noiseReductionLevel / 100 : 0;
        const hpFreq = nrFactor > 0 ? 110 + nrFactor * 110 : 10;
        const hpFilter = ctx.createBiquadFilter();
        hpFilter.type = 'highpass';
        hpFilter.frequency.value = hpFreq;

        const hpFilter2 = ctx.createBiquadFilter();
        hpFilter2.type = 'highpass';
        hpFilter2.frequency.value = hpFreq;

        const humNotch = ctx.createBiquadFilter();
        humNotch.type = 'lowshelf';
        humNotch.frequency.value = 220;
        humNotch.gain.value = nrFactor > 0 ? -18 * nrFactor : 0;

        const lpFilter = ctx.createBiquadFilter();
        lpFilter.type = 'lowpass';
        lpFilter.frequency.value = nrFactor > 0 ? 12000 - nrFactor * 5500 : 20000;

        const gainNode = ctx.createGain();
        gainNode.gain.value = !muted && !deafened ? micGainPct / 100 : 0;
        const micCompressor = ctx.createDynamicsCompressor();
        micCompressor.threshold.value = -12;
        micCompressor.knee.value = 18;
        micCompressor.ratio.value = 4;
        micCompressor.attack.value = 0.005;
        micCompressor.release.value = 0.15;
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
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
        const dspReady = ctx.state === 'running';
        const customFilterWanted =
          opts.noiseSuppression && noiseReductionLevel > 0 && (!isMobile || noiseReductionLevel !== 65);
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
  }, []);

  const wireDataChannel = useCallback(
    (dc, remotePeerId, remoteName) => {
      dcsRef.current[remotePeerId] = dc;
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
        pc.addTrack(localTrack, localStream);
      } else {
        pc.addTransceiver('audio', { direction: 'sendrecv' });
      }
      if (localScreenStreamRef.current) {
        localScreenStreamRef.current.getTracks().forEach((stTrack) => {
          pc.addTrack(stTrack, localScreenStreamRef.current);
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
          setRemoteStreams((prev) => ({ ...prev, [rpId]: stream }));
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
          const offer = await pc.createOffer();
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
        }
      };

      pc.ondatachannel = (ev) => {
        wireDataChannel(ev.channel, rpId, remotePeer.name);
      };

      if (shouldInitiate) {
        const dc = pc.createDataChannel('kora-chat');
        wireDataChannel(dc, rpId, remotePeer.name);
        try {
          const offer = await pc.createOffer();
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
        const res = await fetch('/api/voice-signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'poll',
            peerId: st.peerId,
            name: st.name,
            roomCode: st.roomCode,
            passcode: st.passcodeInput,
            muted: st.muted,
            deafened: st.deafened,
            hasMic: st.hasMic,
            speaking: st.speaking,
          }),
        });
        const data = await res.json();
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
          if (sig.signalType === 'kicked') {
            const kickedRoom = st.roomCode;
            cleanupRoom(false);
            setKickedState({ roomCode: kickedRoom, status: 'idle' });
            return;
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
            const answer = await pc.createAnswer();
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
        setInRoom(true);
        if (soundFx) playTone('join');
      } catch (err) {
        setError(err?.message || 'Bağlantı hatası.');
      } finally {
        setJoining(false);
      }
    },
    [name, roomInput, peerId, passcodeInput, soundFx]
  );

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

  const handleSendChat = async (e) => {
    e?.preventDefault();
    const text = chatText.trim();
    if (!text) return;
    const msgId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const author = name.trim() || 'Misafir';
    const ts = Date.now();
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
    [peerId, name, effectiveMicLive, deafened, micPermission, selfSpeaking, peers, remoteSpeaking]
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-white/80 sm:gap-1.5 sm:px-2.5 sm:text-xs">
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            <span>{participants.length}/8</span>
          </span>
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
              className={`mb-4 overflow-hidden rounded-3xl border border-sky-400/35 bg-black/95 shadow-2xl ${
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
                  screenExpanded ? 'min-h-0 flex-1' : 'aspect-video max-h-[380px] w-full'
                }`}
              >
                <ScreenVideoTile
                  stream={displayedScreenEntry.stream}
                  className="h-full w-full object-contain"
                />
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
              const tone = toneForId(p.peerId);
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
                    {(p.name || '?').slice(0, 1).toLocaleUpperCase('tr-TR')}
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
                  <span className="mb-0.5 px-1 text-[10px] text-white/45">
                    {m.author} ·{' '}
                    {new Date(m.ts).toLocaleTimeString('tr-TR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <div
                    className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-xs ${
                      m.isReaction
                        ? 'bg-transparent px-1 py-0 text-2xl'
                        : m.self
                          ? 'bg-emerald-500/20 text-emerald-100'
                          : 'border border-white/10 bg-white/5 text-white/90'
                    }`}
                  >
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

          <div className="border-t border-white/10 p-3">
            <div className="mb-2 flex items-center gap-1.5">
              {['👍', '🔥', '😂', '👏', '❤️'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => sendReaction(em)}
                  className="cursor-pointer rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-sm transition-transform hover:scale-110 hover:bg-white/10"
                >
                  {em}
                </button>
              ))}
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
                placeholder="Mesaj veya link yaz..."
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

        <div className="mx-auto flex flex-wrap items-center justify-center gap-1.5 sm:mx-0 sm:gap-2">
          {micPermission !== 'granted' ? (
            <button
              type="button"
              disabled={micPermission === 'pending'}
              onClick={() => enableMicrophone()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-emerald-400/45 bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition-all hover:bg-emerald-500/30"
            >
              <Mic className="h-4 w-4" />
              <span>Mikrofon İzni Ver</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMuted((v) => !v)}
              title={muted ? 'Mikrofonu Aç' : 'Mikrofonu Sustur'}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-semibold transition-all ${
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
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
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
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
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
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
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
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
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
            onClick={togglePipOverlay}
            title={pipOpen ? 'Yüzen Popup Penceresini Kapat' : 'Yüzen Popup (Üstte Tut) Aç'}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
              pipOpen
                ? 'border-amber-400/55 bg-amber-500/25 text-amber-100'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            <PictureInPicture2 className="h-4 w-4" />
            <span className="hidden md:inline">{pipOpen ? 'Popup Kapat' : 'Popup'}</span>
          </button>
        </div>

        {/* Hidden PiP Canvas & Video elements */}
        <canvas ref={pipCanvasRef} width={480} height={270} className="hidden" />
        <video ref={pipVideoRef} autoPlay playsInline muted className="sr-only pointer-events-none" />
        <video ref={pipScreenVideoRef} autoPlay playsInline muted className="sr-only pointer-events-none" />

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
    </div>
  );
}
