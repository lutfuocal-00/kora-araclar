import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  File as FileIcon,
  Image as ImageIcon,
  Laptop,
  Pencil,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Upload,
  Wifi,
  X,
} from 'lucide-react';

const DEVICE_NAME_KEY = 'kora-drop-device-name-v1';
const PEER_ID_KEY = 'kora-drop-peer-id-v1';

function detectDeviceIdentity() {
  let peerId = '';
  try {
    const savedId = localStorage.getItem(PEER_ID_KEY) || '';
    if (/^[a-zA-Z0-9_-]{6,40}$/.test(savedId)) {
      peerId = savedId;
    }
  } catch {
    // ignore
  }
  if (!peerId) {
    peerId = `kd_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    try {
      localStorage.setItem(PEER_ID_KEY, peerId);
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

const ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const CHUNK_SIZE = 64 * 1024;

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
  const galleryInputRef = useRef(null);
  const [nearbyPeers, setNearbyPeers] = useState([]);
  const [roomPeers, setRoomPeers] = useState([]);
  const [selectedPeer, setSelectedPeer] = useState(null);

  const [queuedFiles, setQueuedFiles] = useState([]);
  const [quickText, setQuickText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Transfer progress & incoming state
  const [transferState, setTransferState] = useState(null); // { direction: 'send'|'recv', peerName, progress, currentFile, totalBytes, sentBytes }
  const [incomingOffer, setIncomingOffer] = useState(null); // { peerId, peerName, files: [{name,size,mime}], text }
  const [receivedItems, setReceivedItems] = useState([]); // { id, kind: 'file'|'text', name?, size?, mime?, url?, text? }
  const [copiedId, setCopiedId] = useState(null);

  const fileInputRef = useRef(null);
  const progressRef = useRef(null);
  const receivedRef = useRef(null);
  const pcMapRef = useRef(new Map());
  const dcRef = useRef(null);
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

  const sendQueuedOverChannel = useCallback(async (dc, targetPeerName) => {
    const { files, text } = sendQueueRef.current;
    const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
    let sentBytes = 0;

    try {
      if (text && !files.length) {
        dc.send(JSON.stringify({ type: 'text_only', text }));
        setStatusMsg(`Metin "${targetPeerName}" cihazına P2P ile gönderildi.`);
        setQuickText('');
        return;
      }

      dc.bufferedAmountLowThreshold = 256 * 1024;

      const waitBuffer = () =>
        new Promise((resolve) => {
          if (dc.bufferedAmount <= 256 * 1024) return resolve();
          const onLow = () => {
            dc.removeEventListener('bufferedamountlow', onLow);
            resolve();
          };
          dc.addEventListener('bufferedamountlow', onLow);
        });

      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        dc.send(
          JSON.stringify({
            type: 'file_start',
            index: i,
            name: file.name,
            size: file.size,
            mime: file.type || 'application/octet-stream',
          })
        );

        let offset = 0;
        while (offset < file.size) {
          if (dc.readyState !== 'open') throw new Error('Bağlantı kapandı');
          if (dc.bufferedAmount > 512 * 1024) {
            await waitBuffer();
          }
          const slice = file.slice(offset, offset + CHUNK_SIZE);
          const buf = await slice.arrayBuffer();
          dc.send(buf);
          offset += buf.byteLength;
          sentBytes += buf.byteLength;
          setTransferState({
            direction: 'send',
            peerName: targetPeerName,
            currentFile: file.name,
            progress: totalBytes > 0 ? Math.min(100, Math.round((sentBytes / totalBytes) * 100)) : 100,
            sentBytes,
            totalBytes,
          });
        }

        dc.send(JSON.stringify({ type: 'file_end', index: i }));
      }

      if (text) {
        dc.send(JSON.stringify({ type: 'text_only', text }));
      }

      dc.send(JSON.stringify({ type: 'all_done' }));
      setTransferState(null);
      setQueuedFiles([]);
      setQuickText('');
      setStatusMsg(`${files.length} dosya orijinal kalitede "${targetPeerName}" cihazına aktarıldı.`);
    } catch {
      setTransferState(null);
      setErrorMsg('Aktarım sırasında bağlantı kesildi.');
    }
  }, []);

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
              files: files.map((f) => ({ name: f.name, size: f.size, mime: f.type })),
              text,
            })
          );
          setStatusMsg(`"${peerName}" cihazının onaylaması bekleniyor...`);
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
              setStatusMsg(`"${msg.peerName || peerName}" size bir metin gönderdi.`);
              return;
            }
            const totalBytes = (msg.files || []).reduce((acc, f) => acc + (f.size || 0), 0);
            recvBufferRef.current = {
              metaFiles: msg.files || [],
              currentIndex: -1,
              chunks: [],
              receivedBytes: 0,
              totalBytes,
              peerName: msg.peerName || peerName,
            };
            setIncomingOffer({
              peerId,
              peerName: msg.peerName || peerName,
              files: msg.files || [],
              text: msg.text || '',
            });
          } else if (msg.type === 'accept') {
            sendQueuedOverChannel(dc, peerName);
          } else if (msg.type === 'reject') {
            setErrorMsg(`"${peerName}" aktarım isteğini reddetti.`);
            setTransferState(null);
            closeActivePeer(peerId);
          } else if (msg.type === 'file_start') {
            recvBufferRef.current.currentIndex = msg.index;
            recvBufferRef.current.currentMeta = {
              name: msg.name,
              size: msg.size,
              mime: msg.mime || 'application/octet-stream',
            };
            recvBufferRef.current.chunks = [];
          } else if (msg.type === 'file_end') {
            const meta = recvBufferRef.current.currentMeta;
            if (meta) {
              const blob = new Blob(recvBufferRef.current.chunks, { type: meta.mime });
              const url = URL.createObjectURL(blob);
              setReceivedItems((prev) => [
                {
                  id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  kind: 'file',
                  name: meta.name,
                  size: meta.size,
                  mime: meta.mime,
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
            setTransferState(null);
            setStatusMsg('Aktarım tamamlandı! Dosyalarınızı aşağıdan indirebilirsiniz.');
            setTimeout(() => {
              receivedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 140);
          }
        } else {
          // Binary chunk
          const buf = ev.data;
          recvBufferRef.current.chunks.push(buf);
          recvBufferRef.current.receivedBytes += buf.byteLength;
          const total = recvBufferRef.current.totalBytes || 1;
          setTransferState({
            direction: 'recv',
            peerName: recvBufferRef.current.peerName,
            currentFile: recvBufferRef.current.currentMeta?.name || 'Dosya',
            progress: Math.min(100, Math.round((recvBufferRef.current.receivedBytes / total) * 100)),
            sentBytes: recvBufferRef.current.receivedBytes,
            totalBytes: total,
          });
        }
      };

      dc.onerror = () => {
        setTransferState(null);
      };
    },
    [closeActivePeer, sendQueuedOverChannel]
  );

  const createPeerConnection = useCallback(
    (targetPeerId, targetPeerName, isInitiator) => {
      closeActivePeer(targetPeerId);
      const pc = new RTCPeerConnection(ICE_CONFIG);
      pcMapRef.current.set(targetPeerId, pc);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          postSignal({
            action: 'signal',
            peerId: identity.peerId,
            fromName: displayNameRef.current,
            fromDevice: identity.device,
            toPeerId: targetPeerId,
            signalType: 'ice',
            payload: ev.candidate,
          }).catch(() => {});
        }
      };

      pc.ondatachannel = (ev) => {
        setupDataChannel(ev.channel, targetPeerId, targetPeerName, false);
      };

      if (isInitiator) {
        const dc = pc.createDataChannel('kora-drop', { ordered: true });
        setupDataChannel(dc, targetPeerId, targetPeerName, true);
      }

      return pc;
    },
    [closeActivePeer, identity.device, identity.peerId, postSignal, setupDataChannel]
  );

  // Signaling polling loop
  useEffect(() => {
    let active = true;

    const tick = async () => {
      if (!active || document.visibilityState === 'hidden') return;
      try {
        const data = await postSignal({
          action: 'poll',
          peerId: identity.peerId,
          name: displayNameRef.current,
          device: identity.device,
          roomCode: roomCodeRef.current,
        });
        if (!active || !data?.ok) return;
        setNearbyPeers(Array.isArray(data.nearbyPeers) ? data.nearbyPeers : []);
        setRoomPeers(Array.isArray(data.roomPeers) ? data.roomPeers : []);

        if (Array.isArray(data.signals)) {
          for (const sig of data.signals) {
            if (sig.signalType === 'offer') {
              const pc = createPeerConnection(sig.fromPeerId, sig.fromName, false);
              await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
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
              }
            } else if (sig.signalType === 'ice') {
              const pc = pcMapRef.current.get(sig.fromPeerId);
              if (pc && sig.payload) {
                await pc.addIceCandidate(new RTCIceCandidate(sig.payload)).catch(() => {});
              }
            }
          }
        }
      } catch {
        // ignore transient network errors
      }
    };

    tick();
    const id = setInterval(tick, 1800);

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
      clearInterval(id);
      window.removeEventListener('pagehide', onPageHide);
      postSignal({
        action: 'leave',
        peerId: identity.peerId,
        roomCode: roomCodeRef.current,
      }).catch(() => {});
    };
  }, [createPeerConnection, identity.device, identity.peerId, postSignal]);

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
        payload: offer,
      });
    } catch {
      setErrorMsg('P2P bağlantısı başlatılamadı.');
    }
  };

  const handleAcceptIncoming = () => {
    if (!incomingOffer || !dcRef.current) return;
    dcRef.current.send(JSON.stringify({ type: 'accept' }));
    setIncomingOffer(null);
    setStatusMsg('Aktarım kabul edildi, indiriliyor...');
    setTimeout(() => {
      if (progressRef.current) {
        progressRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 80);
  };

  const handleRejectIncoming = () => {
    if (incomingOffer && dcRef.current && dcRef.current.readyState === 'open') {
      dcRef.current.send(JSON.stringify({ type: 'reject' }));
    }
    if (incomingOffer) closeActivePeer(incomingOffer.peerId);
    setIncomingOffer(null);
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
    setRoomCode(code);
    setRoomInput(code);
    setStatusMsg(`Güvenli oda (${code}) açıldı. Linki paylaşarak karşı cihazı doğrudan odaya alabilirsin.`);
  };

  const joinRoomCode = (e) => {
    e.preventDefault();
    const clean = roomInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 6) {
      setErrorMsg('En az 6 karakterli oda kodu girin.');
      return;
    }
    setErrorMsg('');
    setRoomCode(clean);
    setStatusMsg(`"${clean}" odasına bağlanıldı. Aynı odadaki cihazlar aşağıda listelenir.`);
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

  const combinedPeers = [
    ...nearbyPeers.map((p) => ({ ...p, via: 'Aynı Wi-Fi' })),
    ...roomPeers
      .filter((rp) => !nearbyPeers.some((np) => np.peerId === rp.peerId))
      .map((p) => ({ ...p, via: `Oda #${roomCode}` })),
  ];

  return (
    <div className="space-y-5">
      {/* Zero-Server Privacy Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 text-xs text-emerald-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p className="leading-relaxed">
            <strong>WebRTC Uçtan Uca P2P:</strong> Fotoğraf, 4K video ve dosyalarınız{' '}
            <strong>hiçbir sunucuya yüklenmez</strong>; kalite bozulmadan doğrudan cihazdan cihaza
            şifreli (DTLS) aktarılır.
          </p>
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

      {/* Incoming Transfer Request Modal (Centered) */}
      {incomingOffer && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl border border-amber-400/50 bg-[#121622] p-6 text-white shadow-2xl"
          >
            <p className="text-base font-semibold text-amber-200">
              📥 &ldquo;{incomingOffer.peerName}&rdquo; size dosya göndermek istiyor
            </p>
            <p className="mt-1 text-xs text-white/70">
              Dosyalar sunucuya yüklenmeden doğrudan cihazınıza aktarılacaktır.
            </p>
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-black/30 p-3 text-xs text-amber-100/90">
              {incomingOffer.files.map((f, idx) => (
                <li key={idx} className="font-mono-tech truncate">
                  • {f.name} ({formatBytes(f.size)})
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleAcceptIncoming}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-400"
              >
                <Check className="h-4 w-4" />
                Kabul Et (Orijinal Kalite)
              </button>
              <button
                type="button"
                onClick={handleRejectIncoming}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <X className="h-4 w-4" />
                Reddet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress Bar */}
      <div ref={progressRef}>
      {transferState && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ink-primary)]">
              {transferState.direction === 'send' ? 'Gönderiliyor:' : 'Alınıyor:'}{' '}
              {transferState.currentFile}
            </span>
            <span className="font-mono-tech text-sky-300">
              {transferState.progress}% ({formatBytes(transferState.sentBytes)} /{' '}
              {formatBytes(transferState.totalBytes)})
            </span>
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
        <div className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
          <h2 className="text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
            1. Gönderilecek Fotoğraf, Video veya Metin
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
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 px-4 py-5 text-center transition-colors hover:border-[var(--ink-primary)]/45"
          >
            <Upload className="h-5 w-5 text-[var(--ink-muted)]" />
            <p className="mt-1.5 text-xs font-medium text-[var(--ink-primary)]">
              Veya buraya sürükleyip bırakın
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
              Sıkıştırma uygulanmaz · Orijinal dosya olarak gider
            </p>
          </div>

          {queuedFiles.length > 0 && (
            <div className="space-y-1.5">
              {queuedFiles.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/70 px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <FileIcon className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="font-mono-tech shrink-0 text-[10px] text-[var(--ink-muted)]">
                      {formatBytes(f.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQueuedFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="cursor-pointer text-rose-400 hover:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Veya hızlı metin / link yapıştır..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs text-[var(--ink-primary)] focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Nearby Devices & Secure Room */}
        <div className="min-w-0 space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--ink-muted)] uppercase">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span>2. Yakındaki / Odadaki Cihazı Seç</span>
            </h2>
            {roomCode && (
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tech rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                  Oda #{roomCode}
                </span>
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
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/45 p-5 text-center text-xs text-[var(--ink-muted)]">
              <p className="font-medium text-[var(--ink-primary)]">
                Aynı Wi-Fi ağında açık başka cihaz aranıyor...
              </p>
              <p className="mt-1 text-[11px]">
                Diğer cihazda (Android / iPhone / PC) <strong>kora-araclar.vercel.app/kora-drop</strong> sayfasını açtığında burada otomatik görünür.
              </p>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {combinedPeers.map((peer) => {
                const isMobilePeer = /iPhone|Android|iPad/i.test(peer.device);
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
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sky-300">
                        {isMobilePeer ? (
                          <Smartphone className="h-4 w-4" />
                        ) : (
                          <Laptop className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                          {peer.name}
                        </p>
                        <p className="text-[10px] text-[var(--ink-muted)]">
                          {peer.device} · {peer.via}
                        </p>
                      </div>
                    </div>
                    <Send className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Different Network: Secure 8-Char Room Code & Share Link */}
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <p className="text-[11px] text-[var(--ink-muted)]">
              Farklı ağlarda mısınız (ör. 4G ↔ Wi-Fi)? Güvenli oda kodu kur veya link paylaş:
            </p>
            <form onSubmit={joinRoomCode} className="mt-2 flex flex-wrap gap-2">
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
              <div className="mt-3 flex flex-col gap-2 overflow-hidden rounded-xl border border-sky-400/30 bg-sky-500/10 p-3 text-[11px] sm:flex-row sm:items-center sm:justify-between">
                <span className="font-mono-tech min-w-0 flex-1 truncate text-sky-200">
                  {roomShareUrl}
                </span>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(roomShareUrl);
                      setRoomLinkCopied(true);
                      setTimeout(() => setRoomLinkCopied(false), 1600);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-500/30"
                  >
                    {roomLinkCopied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                    {roomLinkCopied ? 'Kopyalandı' : 'Linki Kopyala'}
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
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-400"
                    >
                      <Share2 className="h-3 w-3" />
                      Paylaş
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Received Files & Texts */}
      {receivedItems.length > 0 && (
        <div ref={receivedRef} className="space-y-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-emerald-300">
              Alınan Dosya &amp; Metinler ({receivedItems.length})
            </h3>
            {receivedItems.some((item) => item.kind === 'file') && (
              <button
                type="button"
                onClick={downloadAllReceived}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-400"
              >
                <Download className="h-3.5 w-3.5" />
                Tümünü İndir
              </button>
            )}
          </div>
          {receivedItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 px-4 py-2.5 text-xs"
            >
              {item.kind === 'file' ? (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    {item.mime?.startsWith('image/') && (
                      <img
                        src={item.url}
                        alt={item.name}
                        className="h-11 w-11 shrink-0 rounded-lg border border-white/10 object-cover"
                      />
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
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(item.text);
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--ink-primary)]"
                  >
                    {copiedId === item.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === item.id ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
