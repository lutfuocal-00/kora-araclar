import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Archive,
  Check,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  Image as ImageIcon,
  Laptop,
  Lock,
  Pencil,
  Play,
  QrCode,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { createStoreZipBlob } from '../utils/storeZip';
import { showToast } from '../utils/toast';
import { accountGetMe, accountPost, getAccountToken } from '../utils/accountClient';

const isImageFile = (item) =>
  item?.mime?.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif|svg|bmp)$/i.test(item?.name || '');

const isVideoFile = (item) =>
  item?.mime?.startsWith('video/') || /\.(mp4|mov|webm|m4v|mkv|ogv)$/i.test(item?.name || '');

function inferMimeType(name, mime) {
  if (mime && mime !== 'application/octet-stream') return mime;
  const ext = (name || '').split('.').pop()?.toLowerCase() || '';
  const map = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    mkv: 'video/x-matroska',
    ogv: 'video/ogg',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    avif: 'image/avif',
    svg: 'image/svg+xml',
    bmp: 'image/bmp',
  };
  return map[ext] || mime || 'application/octet-stream';
}

const DEVICE_NAME_KEY = 'kora-drop-device-name-v1';
const PEER_ID_KEY = 'kora-drop-peer-id-v1';
const SOUND_PREF_KEY = 'kora-drop-sound-v1';
const SHARE_CACHE_NAME = 'kora-drop-share-v1';

function detectDeviceIdentity() {
  let peerId = '';
  try {
    const savedId = sessionStorage.getItem(PEER_ID_KEY) || '';
    if (/^[a-zA-Z0-9_-]{6,40}$/.test(savedId)) {
      peerId = savedId;
    }
  } catch {
    // ignore
  }
  if (!peerId) {
    peerId = `kd_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    try {
      sessionStorage.setItem(PEER_ID_KEY, peerId);
    } catch {
      // ignore
    }
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  let osLabel = 'Bilgisayar';
  if (/iPhone/i.test(ua)) osLabel = 'iPhone';
  else if (/iPad/i.test(ua)) osLabel = 'iPad';
  else if (/Android/i.test(ua)) osLabel = 'Android';
  else if (/Windows/i.test(ua)) osLabel = 'Windows PC';
  else if (/Macintosh|Mac OS/i.test(ua)) osLabel = 'Mac';
  else if (/Linux/i.test(ua)) osLabel = 'Linux PC';

  let savedName = '';
  try {
    savedName = localStorage.getItem(DEVICE_NAME_KEY) || '';
  } catch {
    // ignore
  }

  return {
    peerId,
    name: savedName.trim() || osLabel,
    device: osLabel,
  };
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatEta(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '1 sn';
  if (seconds < 60) return `${seconds} sn`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins} dk ${secs} sn`;
}

function playFeedback(kind) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'offer' ? [120, 60, 120] : [70]);
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = kind === 'offer' ? [587.33, 880] : [659.25, 987.77];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.17);
    });
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch {
    // ignore audio/vibrate blocks
  }
}

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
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

const CHUNK_SIZE = 16 * 1024;
const READ_BLOCK_SIZE = 4 * 1024 * 1024;
const RELAY_WS_URL = 'wss://kora-music-bridge.onrender.com/drop-ws';

function createRelayChannelAdapter(ws, targetPeerId) {
  const listeners = new Map();
  const adapter = {
    binaryType: 'arraybuffer',
    isRelay: true,
    get readyState() {
      return ws && ws.readyState === WebSocket.OPEN ? 'open' : 'closed';
    },
    get bufferedAmount() {
      return ws ? ws.bufferedAmount : 0;
    },
    send(data) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (typeof data === 'string') {
        try {
          const parsed = JSON.parse(data);
          ws.send(JSON.stringify({ ...parsed, toPeerId: targetPeerId }));
        } catch {
          ws.send(data);
        }
      } else {
        ws.send(data);
      }
    },
    close() {},
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    _emit(type, ev) {
      listeners.get(type)?.forEach((fn) => fn(ev));
    },
  };
  return adapter;
}

export default function KoraDropTool() {
  const [identity] = useState(detectDeviceIdentity);
  const [displayName, setDisplayName] = useState(identity.name);
  const [roomCode, setRoomCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const q = new URLSearchParams(window.location.search).get('oda') || '';
    const clean = q.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[A-Z0-9]{6,10}$/.test(clean) ? clean : '';
  });
  const [roomInput, setRoomInput] = useState(() => {
    if (typeof window === 'undefined') return '';
    const q = new URLSearchParams(window.location.search).get('oda') || '';
    const clean = q.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[A-Z0-9]{6,10}$/.test(clean) ? clean : '';
  });
  const [roomLinkCopied, setRoomLinkCopied] = useState(false);
  const [roomLocked, setRoomLocked] = useState(false);
  const [isRoomHost, setIsRoomHost] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
  const [videoError, setVideoError] = useState(false);
  const [showRoomPanel, setShowRoomPanel] = useState(Boolean(roomCode));
  const [showDropFriendInvite, setShowDropFriendInvite] = useState(false);
  const [dropFriends, setDropFriends] = useState([]);
  const [dropInviteBusy, setDropInviteBusy] = useState(false);
  const [invitedDropNorm, setInvitedDropNorm] = useState('');
  const [zipBuilding, setZipBuilding] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const galleryInputRef = useRef(null);
  const [nearbyPeers, setNearbyPeers] = useState([]);
  const [roomPeers, setRoomPeers] = useState([]);
  const [discoverNearby, setDiscoverNearby] = useState(false);
  const discoverNearbyRef = useRef(discoverNearby);
  discoverNearbyRef.current = discoverNearby;
  const [selectedPeer, setSelectedPeer] = useState(null);

  const [queuedFiles, setQueuedFiles] = useState([]);
  const [queuedPreviews, setQueuedPreviews] = useState([]);

  useEffect(() => {
    const entries = queuedFiles.map((file) => {
      const item = { name: file.name, mime: file.type };
      const kind = isImageFile(item) ? 'image' : isVideoFile(item) ? 'video' : 'file';
      const url = kind === 'file' ? '' : URL.createObjectURL(file);
      return { kind, url };
    });
    setQueuedPreviews(entries);
    return () => {
      for (const e of entries) {
        if (e.url) URL.revokeObjectURL(e.url);
      }
    };
  }, [queuedFiles]);
  const [quickText, setQuickText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Transfer progress & incoming state
  const [transferState, setTransferState] = useState(null); // { direction: 'send'|'recv', peerId, peerName, progress, currentFile, totalBytes, sentBytes, speedBps, etaSec }
  const [incomingOffer, setIncomingOffer] = useState(null); // { peerId, peerName, files: [{name,size,mime}], text }
  const [receivedItems, setReceivedItems] = useState([]); // { id, kind: 'file'|'text', name?, size?, mime?, url?, text? }
  const [copiedId, setCopiedId] = useState(null);

  const fileInputRef = useRef(null);
  const progressRef = useRef(null);
  const receivedRef = useRef(null);
  const pcMapRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const dcRef = useRef(null);
  const relayWsRef = useRef(null);
  const relayChannelsRef = useRef(new Map());
  const relayFallbackTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const transferStartedAtRef = useRef(0);
  const transferCancelRef = useRef(false);
  const fastPollUntilRef = useRef(0);
  const pendingAcceptPeerRef = useRef(null);
  const triggerFastPollRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const sendQueueRef = useRef({ files: [], text: '', peer: null });
  const recvBufferRef = useRef({
    metaFiles: [],
    currentIndex: -1,
    chunks: [],
    receivedBytes: 0,
    totalBytes: 0,
    peerName: '',
  });
  const displayNameRef = useRef(displayName);
  displayNameRef.current = displayName;
  const roomCodeRef = useRef(roomCode);
  roomCodeRef.current = roomCode;

  const postSignal = useCallback(async (payload) => {
    const res = await fetch('/api/drop-signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.json();
  }, []);

  const closeActivePeer = useCallback((targetPeerId) => {
    const pc = pcMapRef.current.get(targetPeerId);
    if (pc) {
      try {
        pc.close();
      } catch {
        // ignore
      }
      pcMapRef.current.delete(targetPeerId);
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    try {
      if (!wakeLockRef.current && typeof navigator !== 'undefined' && navigator.wakeLock?.request) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      }
    } catch {
      // ignore unsupported or rejected wake lock
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release();
    } catch {
      // ignore
    } finally {
      wakeLockRef.current = null;
    }
  }, []);

  const sendQueuedOverChannel = useCallback(async (dc, targetPeerId, targetPeerName) => {
    const { files, text } = sendQueueRef.current;
    const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
    let sentBytes = 0;
    transferStartedAtRef.current = performance.now();
    transferCancelRef.current = false;
    acquireWakeLock();

    try {
      if (text && !files.length) {
        dc.send(JSON.stringify({ type: 'text_only', text }));
        if (soundEnabledRef.current) playFeedback('done');
        setStatusMsg(`Metin "${targetPeerName}" cihazına P2P ile gönderildi.`);
        setQuickText('');
        return;
      }

      const pc = pcMapRef.current.get(targetPeerId);
      let isLanDirect = false;
      try {
        if (pc?.getStats) {
          const stats = await Promise.race([
            pc.getStats(),
            new Promise((resolve) => setTimeout(() => resolve(null), 150)),
          ]);
          if (stats) {
            let activePair = null;
            const candidates = new Map();
            stats.forEach((report) => {
              if (report.type === 'local-candidate' || report.type === 'remote-candidate') {
                candidates.set(report.id, report.candidateType);
              } else if (report.type === 'candidate-pair' && (report.nominated || report.state === 'succeeded')) {
                activePair = report;
              }
            });
            if (activePair) {
              const localType = candidates.get(activePair.localCandidateId);
              const remoteType = candidates.get(activePair.remoteCandidateId);
              isLanDirect = localType === 'host' && remoteType === 'host';
            }
          }
        }
      } catch {
        // fallback to WAN-safe settings
      }

      const maxSctpMsg = pc?.sctp?.maxMessageSize || 65536;
      const targetChunk = isLanDirect ? 63 * 1024 : 24 * 1024;
      const chunkSize = Math.min(targetChunk, Math.max(CHUNK_SIZE, maxSctpMsg - 1024));
      const lowThreshold = isLanDirect ? 512 * 1024 : 128 * 1024;
      const highWaterMark = isLanDirect ? 2 * 1024 * 1024 : 512 * 1024;
      dc.bufferedAmountLowThreshold = lowThreshold;

      const waitBuffer = () =>
        new Promise((resolve, reject) => {
          if (dc.readyState !== 'open') return reject(new Error('Bağlantı kapandı'));
          if (dc.bufferedAmount <= lowThreshold || transferCancelRef.current) return resolve();

          let settled = false;
          const cleanup = () => {
            dc.removeEventListener('bufferedamountlow', onLow);
            dc.removeEventListener('close', onClose);
            dc.removeEventListener('error', onClose);
            clearInterval(pollId);
          };
          const finish = (err) => {
            if (settled) return;
            settled = true;
            cleanup();
            if (err) reject(err);
            else resolve();
          };
          const onLow = () => {
            if (dc.bufferedAmount <= lowThreshold || transferCancelRef.current) finish();
          };
          const onClose = () => finish(new Error('Bağlantı kapandı'));
          const pollId = setInterval(() => {
            if (dc.readyState !== 'open') finish(new Error('Bağlantı kapandı'));
            else if (dc.bufferedAmount <= lowThreshold || transferCancelRef.current) finish();
          }, 10);

          dc.addEventListener('bufferedamountlow', onLow);
          dc.addEventListener('close', onClose);
          dc.addEventListener('error', onClose);
        });

      let lastUiUpdate = 0;

      for (let i = 0; i < files.length; i += 1) {
        if (transferCancelRef.current) break;
        const file = files[i];
        dc.send(
          JSON.stringify({
            type: 'file_start',
            index: i,
            name: file.name,
            size: file.size,
            mime: inferMimeType(file.name, file.type),
          })
        );

        let offset = 0;
        while (offset < file.size) {
          if (transferCancelRef.current) break;
          if (dc.readyState !== 'open') throw new Error('Bağlantı kapandı');

          const blockEnd = Math.min(file.size, offset + READ_BLOCK_SIZE);
          const blockBuf = await file.slice(offset, blockEnd).arrayBuffer();
          if (!blockBuf || blockBuf.byteLength === 0) {
            throw new Error('Dosya cihazdan okunamadı.');
          }

          const view = new Uint8Array(blockBuf);
          let pos = 0;
          while (pos < view.byteLength) {
            if (transferCancelRef.current) break;
            if (dc.readyState !== 'open') throw new Error('Bağlantı kapandı');
            if (dc.bufferedAmount > highWaterMark) {
              await waitBuffer();
            }
            if (transferCancelRef.current) break;
            const end = Math.min(view.byteLength, pos + chunkSize);
            dc.send(view.subarray(pos, end));
            const sentLen = end - pos;
            pos = end;
            offset += sentLen;
            sentBytes += sentLen;

            const now = performance.now();
            if (now - lastUiUpdate >= 120 || sentBytes >= totalBytes) {
              lastUiUpdate = now;
              const elapsedSec = Math.max(0.25, (now - transferStartedAtRef.current) / 1000);
              const speedBps = sentBytes / elapsedSec;
              const etaSec = speedBps > 0 ? Math.max(0, Math.round((totalBytes - sentBytes) / speedBps)) : 0;
              setTransferState({
                direction: 'send',
                peerId: targetPeerId,
                peerName: targetPeerName,
                currentFile: file.name,
                progress: totalBytes > 0 ? Math.min(100, Math.round((sentBytes / totalBytes) * 100)) : 100,
                sentBytes,
                totalBytes,
                speedBps,
                etaSec,
              });
            }
          }
        }

        if (transferCancelRef.current) break;
        dc.send(JSON.stringify({ type: 'file_end', index: i }));
      }

      if (transferCancelRef.current) {
        setTransferState(null);
        return;
      }

      if (text) {
        dc.send(JSON.stringify({ type: 'text_only', text }));
      }

      dc.send(JSON.stringify({ type: 'all_done' }));
      setTransferState(null);
      setQueuedFiles([]);
      setQuickText('');
      if (soundEnabledRef.current) playFeedback('done');
      showToast(`${files.length} dosya aktarıldı!`);
      setStatusMsg(`${files.length} dosya orijinal kalitede "${targetPeerName}" cihazına aktarıldı.`);
    } catch {
      setTransferState(null);
      if (!transferCancelRef.current) {
        setErrorMsg('Aktarım sırasında bağlantı kesildi.');
      }
    } finally {
      releaseWakeLock();
    }
  }, [acquireWakeLock, releaseWakeLock]);

  const setupDataChannel = useCallback(
    (dc, peerId, peerName, isInitiator) => {
      dc.binaryType = 'arraybuffer';
      dcRef.current = dc;

      dc.onopen = () => {
        if (isInitiator) {
          const { files, text } = sendQueueRef.current;
          dc.send(
            JSON.stringify({
              type: 'meta',
              peerName: displayNameRef.current,
              files: files.map((f) => ({
                name: f.name,
                size: f.size,
                mime: inferMimeType(f.name, f.type),
              })),
              text,
            })
          );
          setStatusMsg(`"${peerName}" cihazının onaylaması bekleniyor...`);
        } else if (pendingAcceptPeerRef.current === peerId) {
          pendingAcceptPeerRef.current = null;
          transferStartedAtRef.current = performance.now();
          transferCancelRef.current = false;
          dc.send(JSON.stringify({ type: 'accept' }));
          setStatusMsg('Aktarım kabul edildi, indiriliyor...');
        }
      };

      dc.onmessage = (ev) => {
        if (typeof ev.data === 'string') {
          let msg;
          try {
            msg = JSON.parse(ev.data);
          } catch {
            return;
          }

          if (msg.type === 'meta') {
            if (msg.text && (!msg.files || msg.files.length === 0)) {
              setReceivedItems((prev) => [
                {
                  id: `txt-${Date.now()}`,
                  kind: 'text',
                  text: msg.text,
                  from: msg.peerName || peerName,
                },
                ...prev,
              ]);
              if (soundEnabledRef.current) playFeedback('done');
              setStatusMsg(`"${msg.peerName || peerName}" size bir metin gönderdi.`);
              return;
            }
            const totalBytes = (msg.files || []).reduce((acc, f) => acc + (f.size || 0), 0);
            const alreadyNotified =
              recvBufferRef.current?.peerId === peerId &&
              Array.isArray(recvBufferRef.current?.metaFiles) &&
              recvBufferRef.current.metaFiles.length > 0;

            recvBufferRef.current = {
              metaFiles: msg.files || [],
              currentIndex: -1,
              chunks: [],
              receivedBytes: 0,
              totalBytes,
              peerId,
              peerName: msg.peerName || peerName,
            };

            if (pendingAcceptPeerRef.current === peerId) {
              pendingAcceptPeerRef.current = null;
              transferStartedAtRef.current = performance.now();
              transferCancelRef.current = false;
              dc.send(JSON.stringify({ type: 'accept' }));
              setStatusMsg('Aktarım kabul edildi, indiriliyor...');
              return;
            }

            if (!alreadyNotified) {
              if (soundEnabledRef.current) playFeedback('offer');
              setIncomingOffer({
                peerId,
                peerName: msg.peerName || peerName,
                files: msg.files || [],
                text: msg.text || '',
              });
            }
          } else if (msg.type === 'accept') {
            sendQueuedOverChannel(dc, peerId, peerName);
          } else if (msg.type === 'reject') {
            setErrorMsg(`"${peerName}" aktarım isteğini reddetti.`);
            setTransferState(null);
            closeActivePeer(peerId);
          } else if (msg.type === 'cancel') {
            transferCancelRef.current = true;
            recvBufferRef.current.chunks = [];
            setIncomingOffer(null);
            setTransferState(null);
            closeActivePeer(peerId);
            setStatusMsg(`"${peerName}" aktarımı iptal etti.`);
          } else if (msg.type === 'file_start') {
            recvBufferRef.current.currentIndex = msg.index;
            recvBufferRef.current.currentMeta = {
              name: msg.name,
              size: msg.size,
              mime: inferMimeType(msg.name, msg.mime),
            };
            recvBufferRef.current.chunks = [];
            const total = recvBufferRef.current.totalBytes || msg.size || 1;
            const recvBytes = recvBufferRef.current.receivedBytes || 0;
            setTransferState({
              direction: 'recv',
              peerId: recvBufferRef.current.peerId || peerId,
              peerName: recvBufferRef.current.peerName,
              currentFile: msg.name,
              progress: Math.min(100, Math.round((recvBytes / total) * 100)),
              sentBytes: recvBytes,
              totalBytes: total,
              speedBps: 0,
              etaSec: 0,
            });
          } else if (msg.type === 'file_end') {
            const meta = recvBufferRef.current.currentMeta;
            if (meta) {
              const resolvedMime = inferMimeType(meta.name, meta.mime);
              const blob = new Blob(recvBufferRef.current.chunks, { type: resolvedMime });
              const url = URL.createObjectURL(blob);
              setReceivedItems((prev) => [
                {
                  id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  kind: 'file',
                  name: meta.name,
                  size: blob.size || meta.size,
                  mime: resolvedMime,
                  url,
                  from: recvBufferRef.current.peerName,
                },
                ...prev,
              ]);
              recvBufferRef.current.chunks = [];
            }
          } else if (msg.type === 'text_only' && msg.text) {
            setReceivedItems((prev) => [
              { id: `txt-${Date.now()}`, kind: 'text', text: msg.text, from: peerName },
              ...prev,
            ]);
          } else if (msg.type === 'all_done') {
            releaseWakeLock();
            setTransferState(null);
            if (soundEnabledRef.current) playFeedback('done');
            showToast('Aktarım tamamlandı!');
            setStatusMsg('Aktarım tamamlandı! Dosyalarınızı aşağıdan indirebilirsiniz.');
            setTimeout(() => {
              receivedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 140);
          }
        } else {
          // Binary chunk
          const buf = ev.data;
          const chunkSize = buf?.byteLength ?? buf?.size ?? 0;
          recvBufferRef.current.chunks.push(buf);
          recvBufferRef.current.receivedBytes += chunkSize;
          const total = recvBufferRef.current.totalBytes || 1;
          const recvBytes = recvBufferRef.current.receivedBytes;
          const now = performance.now();
          if (!recvBufferRef.current.lastUiAt || now - recvBufferRef.current.lastUiAt >= 120 || recvBytes >= total) {
            recvBufferRef.current.lastUiAt = now;
            const elapsedSec = Math.max(0.25, (now - transferStartedAtRef.current) / 1000);
            const speedBps = recvBytes / elapsedSec;
            const etaSec = speedBps > 0 ? Math.max(0, Math.round((total - recvBytes) / speedBps)) : 0;
            setTransferState({
              direction: 'recv',
              peerId: recvBufferRef.current.peerId || peerId,
              peerName: recvBufferRef.current.peerName,
              currentFile: recvBufferRef.current.currentMeta?.name || 'Dosya',
              progress: Math.min(100, Math.round((recvBytes / total) * 100)),
              sentBytes: recvBytes,
              totalBytes: total,
              speedBps,
              etaSec,
            });
          }
        }
      };

      dc.onerror = () => {
        if (dcRef.current !== dc) return;
        recvBufferRef.current.chunks = [];
        releaseWakeLock();
        setTransferState(null);
      };

      dc.onclose = () => {
        if (dcRef.current !== dc) return;
        recvBufferRef.current.chunks = [];
        releaseWakeLock();
      };
    },
    [closeActivePeer, sendQueuedOverChannel]
  );

  const createPeerConnection = useCallback(
    (targetPeerId, targetPeerName, isInitiator) => {
      closeActivePeer(targetPeerId);
      pendingIceRef.current.delete(targetPeerId);
      const pc = new RTCPeerConnection(ICE_CONFIG);
      pcMapRef.current.set(targetPeerId, pc);

      let iceBuffer = [];
      let iceFlushTimer = null;
      const flushIce = () => {
        iceFlushTimer = null;
        if (!iceBuffer.length) return;
        const batch = iceBuffer;
        iceBuffer = [];
        postSignal({
          action: 'signal',
          peerId: identity.peerId,
          fromName: displayNameRef.current,
          fromDevice: identity.device,
          toPeerId: targetPeerId,
          signalType: 'ice_batch',
          payload: batch,
        }).catch(() => {});
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          iceBuffer.push(ev.candidate);
          if (!iceFlushTimer) {
            iceFlushTimer = setTimeout(flushIce, 60);
          }
        } else if (iceBuffer.length) {
          clearTimeout(iceFlushTimer);
          flushIce();
        }
      };

      let handshakeTimer = null;
      const clearTimers = () => {
        clearTimeout(iceFlushTimer);
        clearTimeout(handshakeTimer);
      };

      const handlePeerFailed = () => {
        clearTimers();
        if (pendingAcceptPeerRef.current === targetPeerId) {
          pendingAcceptPeerRef.current = null;
        }
        setIncomingOffer((prev) => (prev?.peerId === targetPeerId ? null : prev));
        setTransferState((prev) => (prev?.peerId === targetPeerId ? null : prev));
        releaseWakeLock();
        setErrorMsg('P2P bağlantı kurulamadı (5G/NAT engeli olabilir). Aynı Wi-Fi ile tekrar deneyin.');
        setStatusMsg('');
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          clearTimeout(handshakeTimer);
        } else if (pc.connectionState === 'failed') {
          handlePeerFailed();
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
          clearTimeout(handshakeTimer);
        } else if (pc.iceConnectionState === 'failed') {
          handlePeerFailed();
        }
      };

      pc.ondatachannel = (ev) => {
        clearTimeout(handshakeTimer);
        setupDataChannel(ev.channel, targetPeerId, targetPeerName, false);
      };

      if (isInitiator) {
        const dc = pc.createDataChannel('kora-drop', { ordered: true });
        setupDataChannel(dc, targetPeerId, targetPeerName, true);
        // Yalnızca bağlantı gerçekten koptuysa/başarısızsa 9 sn sonra ICE restart dene
        handshakeTimer = setTimeout(async () => {
          if (dc.readyState === 'open' || pc.connectionState === 'connected' || pc.connectionState === 'closed') return;
          if (pc.iceConnectionState !== 'disconnected' && pc.iceConnectionState !== 'failed') return;
          try {
            const offer = await pc.createOffer({ iceRestart: true });
            await pc.setLocalDescription(offer);
            await postSignal({
              action: 'signal',
              peerId: identity.peerId,
              fromName: displayNameRef.current,
              fromDevice: identity.device,
              toPeerId: targetPeerId,
              signalType: 'offer',
              payload: { sdp: offer },
            });
            triggerFastPollRef.current?.();
          } catch {
            // ignore restart error
          }
        }, 9000);
      }

      return pc;
    },
    [closeActivePeer, identity.device, identity.peerId, postSignal, setupDataChannel]
  );

  // Signaling polling loop (adaptive fast-poll burst during handshake)
  useEffect(() => {
    let active = true;
    let timerId = null;
    let inFlight = false;

    const scheduleNext = () => {
      if (!active) return;
      clearTimeout(timerId);
      const isBurst = Date.now() < fastPollUntilRef.current;
      timerId = setTimeout(tick, isBurst ? 450 : 1500);
    };

    const tick = async () => {
      if (!active) return;
      if (document.visibilityState === 'hidden') {
        scheduleNext();
        return;
      }
      if (inFlight) return;
      inFlight = true;
      try {
        const data = await postSignal({
          action: 'poll',
          peerId: identity.peerId,
          name: displayNameRef.current,
          device: identity.device,
          roomCode: roomCodeRef.current,
          discoverNearby: discoverNearbyRef.current && !roomCodeRef.current,
        });
        if (!active) return;
        if (data?.roomLocked && !data?.ok) {
          roomCodeRef.current = '';
          setRoomCode('');
          setRoomPeers([]);
          setRoomLocked(false);
          setIsRoomHost(false);
          setErrorMsg(data.error || 'Bu oda kurucu tarafından kilitlendi.');
          return;
        }
        if (!data?.ok) return;
        setNearbyPeers(Array.isArray(data.nearbyPeers) ? data.nearbyPeers : []);
        setRoomPeers(Array.isArray(data.roomPeers) ? data.roomPeers : []);
        setRoomLocked(Boolean(data.roomLocked));
        setIsRoomHost(Boolean(data.isRoomHost));

        if (Array.isArray(data.signals) && data.signals.length > 0) {
          fastPollUntilRef.current = Date.now() + 5000;
          for (const sig of data.signals) {
            if (sig.signalType === 'offer') {
              const sdp = sig.payload?.sdp || sig.payload;
              const offerMeta = sig.payload?.meta;
              if (offerMeta && Array.isArray(offerMeta.files) && offerMeta.files.length > 0) {
                const totalBytes = offerMeta.files.reduce((acc, f) => acc + (f.size || 0), 0);
                recvBufferRef.current = {
                  metaFiles: offerMeta.files,
                  currentIndex: -1,
                  chunks: [],
                  receivedBytes: 0,
                  totalBytes,
                  peerId: sig.fromPeerId,
                  peerName: offerMeta.peerName || sig.fromName,
                };
                if (soundEnabledRef.current) playFeedback('offer');
                setIncomingOffer({
                  peerId: sig.fromPeerId,
                  peerName: offerMeta.peerName || sig.fromName,
                  files: offerMeta.files,
                  text: offerMeta.text || '',
                });
              }

              const existingPc = pcMapRef.current.get(sig.fromPeerId);
              const pc =
                !offerMeta && existingPc && existingPc.connectionState !== 'closed' && existingPc.connectionState !== 'failed'
                  ? existingPc
                  : createPeerConnection(sig.fromPeerId, sig.fromName, false);
              await pc.setRemoteDescription(new RTCSessionDescription(sdp));
              const queuedIce = pendingIceRef.current.get(sig.fromPeerId) || [];
              pendingIceRef.current.delete(sig.fromPeerId);
              for (const cand of queuedIce) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await postSignal({
                action: 'signal',
                peerId: identity.peerId,
                fromName: displayNameRef.current,
                fromDevice: identity.device,
                toPeerId: sig.fromPeerId,
                signalType: 'answer',
                payload: answer,
              });
            } else if (sig.signalType === 'answer') {
              const pc = pcMapRef.current.get(sig.fromPeerId);
              if (pc) {
                await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
                const queuedIce = pendingIceRef.current.get(sig.fromPeerId) || [];
                pendingIceRef.current.delete(sig.fromPeerId);
                for (const cand of queuedIce) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
              }
            } else if (sig.signalType === 'ice' || sig.signalType === 'ice_batch') {
              const candidates =
                sig.signalType === 'ice_batch'
                  ? Array.isArray(sig.payload)
                    ? sig.payload
                    : []
                  : sig.payload
                  ? [sig.payload]
                  : [];
              const pc = pcMapRef.current.get(sig.fromPeerId);
              if (pc && pc.remoteDescription) {
                for (const cand of candidates) {
                  await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                }
              } else if (candidates.length > 0) {
                const prev = pendingIceRef.current.get(sig.fromPeerId) || [];
                pendingIceRef.current.set(sig.fromPeerId, [...prev, ...candidates]);
              }
            }
          }
        }
      } catch {
        // ignore transient network errors
      } finally {
        inFlight = false;
        scheduleNext();
      }
    };

    triggerFastPollRef.current = () => {
      fastPollUntilRef.current = Date.now() + 5000;
      clearTimeout(timerId);
      tick();
    };

    tick();

    const onPageHide = () => {
      try {
        const payload = JSON.stringify({
          action: 'leave',
          peerId: identity.peerId,
          roomCode: roomCodeRef.current,
        });
        navigator.sendBeacon?.('/api/drop-signal', new Blob([payload], { type: 'application/json' }));
      } catch {
        // ignore
      }
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      active = false;
      clearTimeout(timerId);
      triggerFastPollRef.current = null;
      window.removeEventListener('pagehide', onPageHide);
      postSignal({
        action: 'leave',
        peerId: identity.peerId,
        roomCode: roomCodeRef.current,
      }).catch(() => {});
    };
  }, [createPeerConnection, identity.device, identity.peerId, postSignal]);

  // WebSocket aktarım köprüsü (aynı Wi-Fi / strict NAT P2P'yi engellerse otomatik devreye girer)
  useEffect(() => {
    let alive = true;
    let retryTimer = null;
    let activeRelayPeer = '';

    const connect = () => {
      if (!alive) return;
      try {
        const ws = new WebSocket(`${RELAY_WS_URL}?peerId=${encodeURIComponent(identity.peerId)}`);
        ws.binaryType = 'arraybuffer';
        relayWsRef.current = ws;

        ws.onmessage = (ev) => {
          if (typeof ev.data === 'string') {
            let msg;
            try {
              msg = JSON.parse(ev.data);
            } catch {
              return;
            }
            const fromId = msg?.fromPeerId;
            if (!fromId) return;
            activeRelayPeer = fromId;
            let ch = relayChannelsRef.current.get(fromId);
            if (!ch) {
              ch = createRelayChannelAdapter(ws, fromId);
              relayChannelsRef.current.set(fromId, ch);
              setupDataChannel(ch, fromId, msg.peerName || 'Cihaz', false);
            }
            ch.onmessage?.({ data: ev.data });
          } else if (activeRelayPeer) {
            const ch = relayChannelsRef.current.get(activeRelayPeer);
            ch?.onmessage?.({ data: ev.data });
          }
        };

        ws.onclose = () => {
          if (relayWsRef.current === ws) relayWsRef.current = null;
          relayChannelsRef.current.clear();
          if (alive) retryTimer = setTimeout(connect, 3500);
        };
        ws.onerror = () => {
          ws.close();
        };
      } catch {
        if (alive) retryTimer = setTimeout(connect, 5000);
      }
    };

    connect();
    return () => {
      alive = false;
      clearTimeout(retryTimer);
      clearTimeout(relayFallbackTimerRef.current);
      try {
        relayWsRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, [identity.peerId, setupDataChannel]);

  // Generate QR code data URL when QR modal is open
  useEffect(() => {
    if (!showQrModal || !roomCode) {
      setQrDataUrl('');
      return;
    }
    const url = `${window.location.origin}/kora-drop?oda=${roomCode}`;
    QRCode.toDataURL(url, {
      width: 260,
      margin: 2,
      color: { dark: '#0A0B10', light: '#FFFFFF' },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(''));
  }, [roomCode, showQrModal]);

  // Global Ctrl+V / paste support for screenshots, files, and text
  useEffect(() => {
    const onPaste = (e) => {
      const cd = e.clipboardData;
      if (!cd) return;
      const files = Array.from(cd.files || []);
      if (files.length > 0) {
        e.preventDefault();
        const normalized = files.map((f, idx) => {
          if (f.name && f.name !== 'image.png') return f;
          const ext = (f.type || 'image/png').split('/')[1] || 'png';
          return new File([f], `ekran-goruntusu-${Date.now()}-${idx + 1}.${ext}`, {
            type: f.type || 'image/png',
          });
        });
        setQueuedFiles((prev) => [...prev, ...normalized]);
        setStatusMsg(`${normalized.length} dosya/ekran görüntüsü panodan eklendi. Göndermek için cihaz seçin.`);
        return;
      }
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const pastedText = cd.getData('text/plain');
      if (pastedText && pastedText.trim()) {
        e.preventDefault();
        setQuickText(pastedText.trim());
        setStatusMsg('Panodaki metin eklendi. Göndermek için cihaz seçin.');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  // Hydrate files/text shared from Android/OS Share Sheet via PWA Share Target
  useEffect(() => {
    if (typeof window === 'undefined' || !('caches' in window)) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('shared') !== '1') return;

    (async () => {
      try {
        const cache = await caches.open(SHARE_CACHE_NAME);
        const keys = await cache.keys();
        const sharedFiles = [];
        let sharedText = '';

        for (const req of keys) {
          const res = await cache.match(req);
          if (!res) continue;
          const reqUrl = new URL(req.url);
          if (reqUrl.pathname === '/__kora_share_meta__') {
            const meta = await res.json().catch(() => ({}));
            const parts = [meta.title, meta.text, meta.url].filter(Boolean);
            if (parts.length) sharedText = parts.join(' ').trim();
          } else {
            const blob = await res.blob();
            const rawName = decodeURIComponent(reqUrl.searchParams.get('name') || `paylasim-${Date.now()}`);
            sharedFiles.push(new File([blob], rawName, { type: blob.type || 'application/octet-stream' }));
          }
          await cache.delete(req);
        }

        if (sharedFiles.length) setQueuedFiles((prev) => [...prev, ...sharedFiles]);
        if (sharedText) setQuickText((prev) => (prev ? `${prev}\n${sharedText}` : sharedText));
        if (sharedFiles.length || sharedText) {
          setStatusMsg('Paylaşım menüsünden gelen içerik hazır! Göndermek istediğiniz cihazı seçin.');
        }
        params.delete('shared');
        const nextSearch = params.toString();
        history.replaceState(null, '', `/kora-drop${nextSearch ? `?${nextSearch}` : ''}`);
      } catch {
        // ignore share cache errors
      }
    })();
  }, []);

  const handleStartSend = async (peer) => {
    if (!queuedFiles.length && !quickText.trim()) {
      setErrorMsg('Göndermek için önce fotoğraf, video, dosya veya metin ekleyin.');
      return;
    }
    setErrorMsg('');
    setStatusMsg(`"${peer.name}" cihazına bağlanılıyor...`);
    setSelectedPeer(peer);
    sendQueueRef.current = { files: queuedFiles, text: quickText.trim(), peer };

    try {
      const pc = createPeerConnection(peer.peerId, peer.name, true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await postSignal({
        action: 'signal',
        peerId: identity.peerId,
        fromName: displayNameRef.current,
        fromDevice: identity.device,
        toPeerId: peer.peerId,
        signalType: 'offer',
        payload: {
          sdp: offer,
          meta: {
            peerName: displayNameRef.current,
            files: queuedFiles.map((f) => ({
              name: f.name,
              size: f.size,
              mime: inferMimeType(f.name, f.type),
            })),
            text: quickText.trim(),
          },
        },
      });
      triggerFastPollRef.current?.();

      // WebRTC 3.5 saniyede açılmazsa (aynı Wi-Fi mDNS/hairpinning engeli) otomatik WSS köprüsüne geç
      clearTimeout(relayFallbackTimerRef.current);
      relayFallbackTimerRef.current = setTimeout(() => {
        const curPc = pcMapRef.current.get(peer.peerId);
        const curDc = dcRef.current;
        if (curDc && curDc.readyState === 'open' && !curDc.isRelay) return;
        if (curPc && curPc.connectionState === 'connected') return;
        const ws = relayWsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          closeActivePeer(peer.peerId);
          const relayDc = createRelayChannelAdapter(ws, peer.peerId);
          relayChannelsRef.current.set(peer.peerId, relayDc);
          setupDataChannel(relayDc, peer.peerId, peer.name, true);
          relayDc.onopen?.();
        }
      }, 3500);
    } catch {
      setErrorMsg('P2P bağlantısı başlatılamadı.');
    }
  };

  const handleAcceptIncoming = () => {
    if (!incomingOffer) return;
    const targetPeerId = incomingOffer.peerId;
    const firstFile = incomingOffer.files?.[0];
    const totalBytes = (incomingOffer.files || []).reduce((acc, f) => acc + (f.size || 0), 0);
    setIncomingOffer(null);
    acquireWakeLock();
    if (dcRef.current && dcRef.current.readyState === 'open') {
      pendingAcceptPeerRef.current = null;
      transferStartedAtRef.current = performance.now();
      transferCancelRef.current = false;
      dcRef.current.send(JSON.stringify({ type: 'accept' }));
      setStatusMsg('Aktarım kabul edildi, indiriliyor...');
      if (firstFile) {
        setTransferState({
          direction: 'recv',
          peerId: targetPeerId,
          peerName: incomingOffer.peerName,
          currentFile: firstFile.name,
          progress: 0,
          sentBytes: 0,
          totalBytes: totalBytes || 1,
          speedBps: 0,
          etaSec: 0,
        });
      }
    } else {
      pendingAcceptPeerRef.current = targetPeerId;
      setStatusMsg('Bağlantı kuruluyor, indirme başlayacak...');
      triggerFastPollRef.current?.();
    }
    setTimeout(() => {
      if (progressRef.current) {
        progressRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 80);
  };

  const handleRejectIncoming = () => {
    pendingAcceptPeerRef.current = null;
    if (incomingOffer && dcRef.current && dcRef.current.readyState === 'open') {
      dcRef.current.send(JSON.stringify({ type: 'reject' }));
    }
    if (incomingOffer) closeActivePeer(incomingOffer.peerId);
    setIncomingOffer(null);
  };

  const handleCancelTransfer = () => {
    transferCancelRef.current = true;
    try {
      if (dcRef.current && dcRef.current.readyState === 'open') {
        dcRef.current.send(JSON.stringify({ type: 'cancel' }));
      }
    } catch {
      // ignore
    }
    if (transferState?.peerId) {
      closeActivePeer(transferState.peerId);
    }
    recvBufferRef.current.chunks = [];
    setTransferState(null);
    setStatusMsg('Aktarım iptal edildi.');
  };

  const toggleRoomLock = async () => {
    if (!roomCode) return;
    const nextLocked = !roomLocked;
    try {
      const res = await postSignal({
        action: 'lock_room',
        peerId: identity.peerId,
        roomCode,
        locked: nextLocked,
      });
      if (res?.ok) {
        setRoomLocked(Boolean(res.roomLocked));
        setStatusMsg(
          res.roomLocked
            ? 'Oda kilitlendi! Artık dışarıdan yeni kimse katılamaz.'
            : 'Oda kilidi açıldı, yeni cihazlar katılabilir.'
        );
      } else {
        setErrorMsg(res?.error || 'Oda kilidi değiştirilemedi.');
      }
    } catch {
      setErrorMsg('Oda kilidi güncellenemedi.');
    }
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SOUND_PREF_KEY, next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const createRoomCode = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const rand = new Uint8Array(8);
    crypto.getRandomValues(rand);
    let code = '';
    for (let i = 0; i < 8; i += 1) {
      code += alphabet[rand[i] % alphabet.length];
    }
    setErrorMsg('');
    setRoomLocked(false);
    setIsRoomHost(true);
    setRoomCode(code);
    setRoomInput(code);
    setStatusMsg(`Güvenli oda (${code}) açıldı. Linki veya QR kodu paylaşarak karşı cihazı doğrudan odaya alabilirsin.`);
    return code;
  };

  const joinRoomCode = (e) => {
    e.preventDefault();
    const clean = roomInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 6) {
      setErrorMsg('En az 6 karakterli oda kodu girin.');
      return;
    }
    setErrorMsg('');
    setRoomLocked(false);
    setRoomCode(clean);
    setStatusMsg(`"${clean}" odasına bağlanılıyor...`);
  };

  const roomShareUrl =
    roomCode && typeof window !== 'undefined'
      ? `${window.location.origin}/kora-drop?oda=${roomCode}`
      : '';

  const leaveRoom = () => {
    const prevRoom = roomCodeRef.current || roomCode;
    // Update ref synchronously so any in-flight poll stops re-announcing to prevRoom immediately
    roomCodeRef.current = '';
    setRoomCode('');
    setRoomInput('');
    setRoomPeers([]);
    setRoomLocked(false);
    setIsRoomHost(false);
    setShowQrModal(false);
    setSelectedPeer(null);
    for (const pid of Array.from(pcMapRef.current.keys())) {
      closeActivePeer(pid);
    }
    setStatusMsg('Odadan ayrıldınız.');
    if (typeof window !== 'undefined' && window.location.search.includes('oda=')) {
      history.replaceState(null, '', '/kora-drop');
    }
    if (prevRoom) {
      postSignal({
        action: 'leave',
        peerId: identity.peerId,
        roomCode: prevRoom,
      }).catch(() => {});
    }
  };

  const downloadAllReceived = () => {
    const files = receivedItems.filter((item) => item.kind === 'file' && item.url);
    files.forEach((item, idx) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }, idx * 240);
    });
  };

  const downloadAllAsZip = async () => {
    const files = receivedItems.filter((item) => item.kind === 'file' && item.url);
    if (!files.length || zipBuilding) return;
    setZipBuilding(true);
    try {
      const entries = await Promise.all(
        files.map(async (item) => ({
          name: item.name,
          blob: await fetch(item.url).then((r) => r.blob()),
        }))
      );
      const zipBlob = await createStoreZipBlob(entries);
      const zipUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = zipUrl;
      a.download = `kora-drop-${files.length}-dosya.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(zipUrl), 5000);
    } catch {
      setErrorMsg('ZIP paketi oluşturulurken hata oluştu.');
    } finally {
      setZipBuilding(false);
    }
  };

  const combinedPeers = roomCode
    ? roomPeers.map((p) => ({ ...p, via: `Oda #${roomCode}` }))
    : discoverNearby
      ? nearbyPeers.map((p) => ({ ...p, via: 'Aynı Wi-Fi' }))
      : [];

  return (
    <div className="space-y-5">
      {/* Compact Privacy & Live Radar Bar */}
      <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="font-medium">Sunucusuz · DTLS</span>
          </div>
          <span
            title={
              transferState
                ? 'Aktarım sürüyor'
                : combinedPeers.length > 0
                  ? `${combinedPeers.length} cihaz hazır`
                  : "Wi-Fi'da cihaz aranıyor"
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/25 px-2.5 py-0.5 text-[10px] font-medium text-[var(--ink-primary)]"
          >
            <span className="relative flex h-4 w-4 items-center justify-center">
              <span
                className={`absolute inline-flex h-4 w-4 animate-ping rounded-full opacity-55 ${
                  transferState
                    ? 'bg-amber-400'
                    : combinedPeers.length > 0
                      ? 'bg-emerald-400'
                      : 'bg-sky-400'
                }`}
              />
              <Wifi
                className={`relative h-3 w-3 ${
                  transferState
                    ? 'text-amber-300'
                    : combinedPeers.length > 0
                      ? 'text-emerald-300'
                      : 'text-sky-300'
                }`}
              />
            </span>
            {transferState ? (
              <span>Aktarım</span>
            ) : combinedPeers.length > 0 ? (
              <span>{combinedPeers.length} hazır</span>
            ) : null}
          </span>
        </div>

        <div className="flex w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs sm:w-auto sm:shrink-0">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="shrink-0 text-[var(--ink-muted)]">Adın:</span>
            <input
              type="text"
              value={displayName}
              maxLength={30}
              placeholder={identity.device}
              onChange={(e) => {
                const v = e.target.value;
                setDisplayName(v);
                try {
                  if (v.trim()) localStorage.setItem(DEVICE_NAME_KEY, v.trim());
                  else localStorage.removeItem(DEVICE_NAME_KEY);
                } catch {
                  // ignore
                }
              }}
              className="min-w-0 flex-1 border-b border-dashed border-white/25 bg-transparent pb-0.5 font-semibold text-[var(--ink-primary)] focus:border-emerald-400 focus:outline-none sm:w-32 sm:flex-none"
            />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Pencil className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
            <span className="font-mono-tech text-[10px] text-emerald-300">{identity.device}</span>
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'Ses & Titreşim Açık' : 'Ses & Titreşim Kapalı'}
              className="ml-1 inline-flex cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-300" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-200">
          {statusMsg}
        </div>
      )}

      {/* Incoming Transfer Request Modal (Centered via Portal) */}
      {incomingOffer &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm rounded-3xl border border-amber-400/50 bg-[#121622] p-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-amber-200">
                  {incomingOffer.peerName}
                </p>
                <span className="font-mono-tech shrink-0 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                  {incomingOffer.files.length} dosya
                </span>
              </div>
              <ul className="mt-3 max-h-36 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-black/30 p-2.5 text-xs text-amber-100/90">
                {incomingOffer.files.map((f, idx) => (
                  <li key={idx} className="font-mono-tech flex items-center justify-between gap-2">
                    <span className="truncate">{f.name}</span>
                    <span className="shrink-0 text-[10px] text-white/55">{formatBytes(f.size)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleRejectIncoming}
                  aria-label="Reddet"
                  title="Reddet"
                  className="inline-flex h-11 cursor-pointer items-center justify-center rounded-2xl border border-rose-400/40 bg-rose-500/15 text-rose-200 transition-colors hover:bg-rose-500/25"
                >
                  <X className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={handleAcceptIncoming}
                  aria-label="Kabul Et"
                  title="Kabul Et"
                  className="inline-flex h-11 cursor-pointer items-center justify-center rounded-2xl bg-emerald-500 text-white transition-colors hover:bg-emerald-400"
                >
                  <Check className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Progress Bar */}
      <div ref={progressRef}>
      {transferState && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--ink-primary)]">
              {transferState.direction === 'send' ? 'Gönderiliyor:' : 'Alınıyor:'}{' '}
              {transferState.currentFile}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tech text-sm font-semibold text-sky-300">
                {transferState.progress}%
              </span>
              <button
                type="button"
                onClick={handleCancelTransfer}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <X className="h-3 w-3" />
                İptal Et
              </button>
            </div>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-sky-400 transition-all duration-150"
              style={{ width: `${transferState.progress}%` }}
            />
          </div>
        </div>
      )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Files / Text to Send */}
        <div className="min-w-0 space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
          <h2 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            1. Gönderilecekler
          </h2>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              if (list.length) setQueuedFiles((prev) => [...prev, ...list]);
              e.target.value = '';
            }}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              if (list.length) setQueuedFiles((prev) => [...prev, ...list]);
              e.target.value = '';
            }}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
            >
              <ImageIcon className="h-4 w-4" />
              <span>Galeri (Foto / Video)</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3 py-2.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]/40"
            >
              <Upload className="h-4 w-4" />
              <span>Dosya Seç</span>
            </button>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const list = Array.from(e.dataTransfer.files || []);
              if (list.length) setQueuedFiles((prev) => [...prev, ...list]);
            }}
            className="hidden sm:flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-4 py-4 text-center transition-colors hover:border-[var(--ink-primary)]/45"
          >
            <Upload className="h-4 w-4 text-[var(--ink-muted)]" />
            <p className="mt-1 text-xs font-medium text-[var(--ink-primary)]">
              Sürükle bırak · Ctrl+V ile yapıştır
            </p>
          </div>

          {queuedFiles.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1 text-[11px] text-[var(--ink-muted)]">
                <span>Seçilenler ({queuedFiles.length})</span>
                <button
                  type="button"
                  onClick={() => setQueuedFiles([])}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium text-rose-300 transition-colors hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Temizle</span>
                </button>
              </div>
              {queuedFiles.map((f, idx) => {
                const preview = queuedPreviews[idx];
                return (
                  <div
                    key={`${f.name}-${f.size}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {preview?.kind === 'image' && preview.url ? (
                        <img
                          src={preview.url}
                          alt={f.name}
                          className="h-9 w-9 shrink-0 rounded-lg border border-white/15 object-cover"
                        />
                      ) : preview?.kind === 'video' && preview.url ? (
                        <video
                          src={`${preview.url}#t=0.1`}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-9 w-9 shrink-0 rounded-lg border border-white/15 bg-black object-cover"
                        />
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-black/20">
                          <FileIcon className="h-4 w-4 text-[var(--ink-muted)]" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">{f.name}</p>
                        <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                          {formatBytes(f.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Kaldır"
                      className="shrink-0 cursor-pointer p-1 text-rose-400 hover:text-rose-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Hızlı metin / link..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Nearby Devices & Secure Room */}
        <div className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span>2. Cihaz Seç</span>
            </h2>
            {!roomCode && (
              <button
                type="button"
                onClick={() => {
                  const next = !discoverNearby;
                  setDiscoverNearby(next);
                  discoverNearbyRef.current = next;
                  if (!next) setNearbyPeers([]);
                  triggerFastPollRef.current?.();
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                  discoverNearby
                    ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/15 bg-white/5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Wifi className="h-2.5 w-2.5" />
                {discoverNearby ? "Aynı Wi-Fi: Açık" : "Aynı Wi-Fi: Gizli"}
              </button>
            )}
            {roomCode && (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <span className="font-mono-tech rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                  Oda #{roomCode}
                </span>
                {isRoomHost ? (
                  <button
                    type="button"
                    onClick={toggleRoomLock}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                      roomLocked
                        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                        : 'border-white/15 bg-white/5 text-[var(--ink-primary)] hover:bg-white/10'
                    }`}
                  >
                    {roomLocked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                    {roomLocked ? 'Kilitli (Aç)' : 'Odayı Kilitle'}
                  </button>
                ) : roomLocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    <Lock className="h-2.5 w-2.5" />
                    Kilitli
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={leaveRoom}
                  className="cursor-pointer rounded-full border border-rose-400/35 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  Odadan Ayrıl
                </button>
              </div>
            )}
          </div>

          {combinedPeers.length === 0 ? (
            <div
              aria-label="Aynı Wi-Fi'da cihaz aranıyor"
              className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 py-6 text-center"
            >
              <div className="relative flex h-12 w-12 items-center justify-center">
                <span className="absolute inline-flex h-12 w-12 animate-ping rounded-full border border-sky-400/50 bg-sky-400/15 opacity-60" />
                <span className="absolute inline-flex h-8 w-8 animate-pulse rounded-full border border-sky-400/40 bg-sky-400/10" />
                <Wifi className="relative h-5 w-5 text-sky-300" />
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {combinedPeers.map((peer) => {
                const dev = peer.device || '';
                const isIos = /iPhone|iPad/i.test(dev);
                const isAndroid = /Android/i.test(dev);
                const isMac = /Mac/i.test(dev);
                const isWin = /Windows/i.test(dev);
                const isMobilePeer = isIos || isAndroid;
                const badgeCls = isAndroid
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                  : isIos
                  ? 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                  : isMac
                  ? 'border-violet-400/35 bg-violet-500/15 text-violet-300'
                  : isWin
                  ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                  : 'border-white/15 bg-white/5 text-[var(--ink-muted)]';
                const badgeLabel = isAndroid
                  ? 'Android'
                  : isIos
                  ? 'iOS'
                  : isMac
                  ? 'Mac'
                  : isWin
                  ? 'Windows'
                  : dev || 'Cihaz';
                const isSel = selectedPeer?.peerId === peer.peerId;
                return (
                  <button
                    key={peer.peerId}
                    type="button"
                    onClick={() => handleStartSend(peer)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-colors ${
                      isSel
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/75 hover:border-[var(--ink-primary)]/45'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${badgeCls}`}
                      >
                        {isMobilePeer ? (
                          <Smartphone className="h-4 w-4" />
                        ) : (
                          <Laptop className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                            {peer.name}
                          </p>
                          <span
                            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold leading-none ${badgeCls}`}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        <p className="truncate text-[10px] text-[var(--ink-muted)]">
                          {peer.via}
                        </p>
                      </div>
                    </div>
                    <Send className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Different Network: Clear Button + Room Panel (URL hidden, action buttons only) */}
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRoomPanel((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/12 px-3 py-1.5 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20"
              >
                <span>Farklı Ağda mısın? Oda Kodu / Link</span>
                <span className="text-[10px] opacity-80">{showRoomPanel || roomCode ? '▲' : '▼'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!getAccountToken()) {
                    window.dispatchEvent(new CustomEvent('kora-open-account', { detail: { mode: 'register' } }));
                    return;
                  }
                  if (showDropFriendInvite) {
                    setShowDropFriendInvite(false);
                    return;
                  }
                  setDropInviteBusy(true);
                  setShowDropFriendInvite(true);
                  const res = await accountGetMe();
                  setDropInviteBusy(false);
                  if (!res.ok || !res.user) {
                    setShowDropFriendInvite(false);
                    window.dispatchEvent(new CustomEvent('kora-open-account', { detail: { mode: 'register' } }));
                    return;
                  }
                  setDropFriends(res.friends || []);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Arkadaş Davet Et</span>
              </button>
            </div>

            {showDropFriendInvite && (
              <div className="mt-2.5 space-y-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-200">
                  <span>Arkadaşını Kora Drop’a Davet Et</span>
                  <button
                    type="button"
                    onClick={() => setShowDropFriendInvite(false)}
                    className="cursor-pointer rounded-lg p-0.5 text-white/60 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {dropInviteBusy ? (
                  <p className="text-[11px] text-white/60">Arkadaşlar yükleniyor...</p>
                ) : dropFriends.length === 0 ? (
                  <p className="text-[11px] text-white/60">
                    Henüz ekli arkadaşın yok. Sağ üstteki Menü’den arkadaş ekleyebilirsin.
                  </p>
                ) : (
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {dropFriends.map((f) => (
                      <div
                        key={f.norm}
                        className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-2.5 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {f.avatar ? (
                            <img src={f.avatar} alt="" className="h-6 w-6 shrink-0 rounded-lg object-cover" />
                          ) : (
                            <span
                              style={{ backgroundColor: `${f.bgColor || '#10b981'}33` }}
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold text-white"
                            >
                              {f.username.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-white">{f.username}</p>
                            <p className="truncate text-[10px] text-white/50">
                              {f.hidden ? 'Gizli' : f.online ? `Çevrimiçi · ${f.tool || ''}` : 'Çevrimdışı'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const code = roomCodeRef.current || roomCode || createRoomCode();
                            setInvitedDropNorm(f.norm);
                            const res = await accountPost('invite_friend', {
                              targetNorm: f.norm,
                              roomCode: code,
                              kind: 'drop',
                            });
                            if (res.ok) {
                              showToast(`${f.username} kişisine Kora Drop daveti gönderildi`);
                            }
                            setTimeout(() => setInvitedDropNorm(''), 1800);
                          }}
                          className="shrink-0 cursor-pointer rounded-lg bg-emerald-400 px-2.5 py-1 text-[10px] font-semibold text-black hover:opacity-90"
                        >
                          {invitedDropNorm === f.norm ? 'Gönderildi' : 'Davet Et'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(showRoomPanel || Boolean(roomCode)) && (
              <div className="mt-2.5 space-y-2.5">
                <form onSubmit={joinRoomCode} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={roomInput}
                    maxLength={10}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    placeholder="Oda Kodu"
                    className="font-mono-tech w-32 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs text-[var(--ink-primary)] uppercase focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="cursor-pointer rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-white/5"
                  >
                    Odaya Katıl
                  </button>
                  <button
                    type="button"
                    onClick={createRoomCode}
                    className="cursor-pointer rounded-xl bg-[var(--ink-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--bg-primary)]"
                  >
                    Oda Kur
                  </button>
                </form>

                {roomShareUrl && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/10 p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(roomShareUrl);
                        setRoomLinkCopied(true);
                        showToast('Oda bağlantısı kopyalandı');
                        setTimeout(() => setRoomLinkCopied(false), 1600);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-500/30"
                    >
                      {roomLinkCopied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                      {roomLinkCopied ? 'Kopyalandı' : 'Linki Kopyala'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 hover:bg-sky-500/30"
                    >
                      <QrCode className="h-3 w-3" />
                      QR Göster
                    </button>
                    {typeof navigator !== 'undefined' && navigator.share && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator
                            .share({
                              title: 'Kora Drop Odasına Katıl',
                              text: `Doğrudan dosya aktarımı için odama katıl (#${roomCode})`,
                              url: roomShareUrl,
                            })
                            .catch(() => {});
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-400"
                      >
                        <Share2 className="h-3 w-3" />
                        Paylaş
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* QR Code Modal (Centered via Portal) */}
      {showQrModal &&
        roomShareUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowQrModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-3xl border border-sky-400/40 bg-[#121622] p-6 text-center text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-semibold text-sky-300">
                  Oda #{roomCode}
                </span>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="cursor-pointer rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 flex justify-center rounded-2xl bg-white p-3">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={`Oda ${roomCode} QR Kodu`} className="h-52 w-52" />
                ) : (
                  <div className="flex h-52 w-52 items-center justify-center text-xs text-slate-500">
                    QR hazırlanıyor...
                  </div>
                )}
              </div>
              <p className="mt-3 text-xs text-white/75">
                Diğer cihazın kamerasıyla okutarak doğrudan odaya katılabilirsiniz.
              </p>
            </div>
          </div>,
          document.body
        )}

      {/* Received Files & Texts */}
      {receivedItems.length > 0 && (
        <div ref={receivedRef} className="space-y-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-emerald-300">
              Alınan Dosya &amp; Metinler ({receivedItems.length})
            </h3>
            {receivedItems.some((item) => item.kind === 'file') && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={zipBuilding}
                  onClick={downloadAllAsZip}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-60"
                >
                  <Archive className="h-3.5 w-3.5" />
                  {zipBuilding ? 'ZIP Hazırlanıyor...' : 'ZIP Olarak İndir'}
                </button>
                <button
                  type="button"
                  onClick={downloadAllReceived}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tümünü İndir
                </button>
              </div>
            )}
          </div>
          {receivedItems.map((item) => {
            const isUrl = item.kind === 'text' && /^https?:\/\/\S+$/i.test((item.text || '').trim());
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 px-4 py-2.5 text-xs"
              >
                {item.kind === 'file' ? (
                  <>
                    <div className="flex min-w-0 items-center gap-3">
                      {isImageFile(item) && (
                        <button
                          type="button"
                          onClick={() => {
                            setVideoError(false);
                            setPreviewItem(item);
                          }}
                          title="Büyüt"
                          className="shrink-0 cursor-pointer overflow-hidden rounded-lg border border-white/15 transition-transform hover:scale-105"
                        >
                          <img
                            src={item.url}
                            alt={item.name}
                            className="h-12 w-12 object-cover"
                          />
                        </button>
                      )}
                      {isVideoFile(item) && (
                        <button
                          type="button"
                          onClick={() => {
                            setVideoError(false);
                            setPreviewItem(item);
                          }}
                          title="Büyüt ve Oynat"
                          className="relative shrink-0 cursor-pointer overflow-hidden rounded-lg border border-white/15 bg-black transition-transform hover:scale-105"
                        >
                          <video
                            src={`${item.url}#t=0.1`}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-14 w-20 object-cover"
                          />
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                            <Play className="h-4 w-4 fill-white text-white drop-shadow" />
                          </span>
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--ink-primary)]">{item.name}</p>
                        <p className="font-mono-tech text-[10px] text-[var(--ink-muted)]">
                          {formatBytes(item.size)} · Gönderen: {item.from}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {typeof navigator !== 'undefined' && navigator.share && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const blob = await fetch(item.url).then((r) => r.blob());
                              const file = new File([blob], item.name, { type: item.mime });
                              if (navigator.canShare?.({ files: [file] })) {
                                await navigator.share({ files: [file], title: item.name });
                              }
                            } catch {
                              // user cancelled
                            }
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Galeriye Kaydet
                        </button>
                      )}
                      <a
                        href={item.url}
                        download={item.name}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-400"
                      >
                        <Download className="h-3.5 w-3.5" />
                        İndir
                      </a>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="font-mono-tech max-w-xl break-all text-xs text-[var(--ink-primary)]">
                      {item.text}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {isUrl && (
                        <a
                          href={item.text.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Aç
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(item.text);
                          setCopiedId(item.id);
                          showToast('Metin kopyalandı');
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                      >
                        {copiedId === item.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedId === item.id ? 'Kopyalandı' : 'Kopyala'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
      {/* Fullscreen Media Lightbox Modal (Centered via Portal) */}
      {previewItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[125] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            onClick={() => setPreviewItem(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[90dvh] w-full max-w-3xl flex-col items-center gap-3 rounded-3xl border border-white/15 bg-[#0E121B] p-4 shadow-2xl"
            >
              <div className="flex w-full items-center justify-between gap-3">
                <span className="truncate text-xs font-semibold text-white">{previewItem.name}</span>
                <div className="flex items-center gap-2">
                  <a
                    href={previewItem.url}
                    download={previewItem.name}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    İndir
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    aria-label="Kapat"
                    className="cursor-pointer rounded-full border border-white/15 bg-white/10 p-1.5 text-white hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {isImageFile(previewItem) ? (
                <img
                  src={previewItem.url}
                  alt={previewItem.name}
                  className="max-h-[75dvh] w-auto rounded-2xl object-contain"
                />
              ) : videoError ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-black/50 p-6 text-center text-xs text-white/80">
                  <p>Bu video biçimi tarayıcıda ön izlenemiyor. İndirip cihazınızda açabilirsiniz.</p>
                  <a
                    href={previewItem.url}
                    download={previewItem.name}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400"
                  >
                    <Download className="h-4 w-4" />
                    Videoyu İndir
                  </a>
                </div>
              ) : (
                <video
                  key={previewItem.id}
                  controls
                  autoPlay
                  muted
                  playsInline
                  preload="auto"
                  onError={() => setVideoError(true)}
                  className="max-h-[75dvh] w-full rounded-2xl bg-black"
                >
                  <source src={previewItem.url} type={previewItem.mime || 'video/mp4'} />
                </video>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
