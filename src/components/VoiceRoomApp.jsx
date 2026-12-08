import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioWaveform,
  Check,
  Copy,
  Crown,
  HeadphoneOff,
  Headphones,
  KeyRound,
  Link2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  Radio,
  Send,
  Settings2,
  Shield,
  Sliders,
  Sparkles,
  Unlock,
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
  ],
};

function randomPeerId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `v-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `v-${Math.random().toString(36).slice(2, 12)}`;
}

function randomRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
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

function RemoteAudioSink({ stream, volume = 1, deafened = false }) {
  const audioRef = useRef(null);
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !stream) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.muted = Boolean(deafened);
    el.volume = Math.max(0, Math.min(1, volume));
    el.play?.().catch(() => {});
  }, [stream, volume, deafened]);

  return <audio ref={audioRef} autoPlay playsInline className="hidden" />;
}

export default function VoiceRoomApp({ embedded = false }) {
  const [peerId] = useState(() => randomPeerId());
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
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Audio / Mic controls (NO auto permission on load!)
  const [micPermission, setMicPermission] = useState('idle'); // 'idle' | 'pending' | 'granted' | 'denied'
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [pushToTalk, setPushToTalk] = useState(false);
  const [pttDown, setPttDown] = useState(false);
  const [noiseSuppression, setNoiseSuppression] = useState(true);
  const [echoCancellation, setEchoCancellation] = useState(true);
  const [autoGainControl, setAutoGainControl] = useState(true);
  const [micGainPct, setMicGainPct] = useState(100);
  const [masterVolPct, setMasterVolPct] = useState(100);
  const [soundFx, setSoundFx] = useState(true);
  const [micLevel, setMicLevel] = useState(0);
  const [selfSpeaking, setSelfSpeaking] = useState(false);
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [peerVolumes, setPeerVolumes] = useState({}); // { [peerId]: 0..100 }
  const [remoteStreams, setRemoteStreams] = useState({}); // { [peerId]: MediaStream }
  const [remoteSpeaking, setRemoteSpeaking] = useState({}); // { [peerId]: boolean }

  // UI & Chat
  const [mobileTab, setMobileTab] = useState('voice'); // 'voice' | 'chat'
  const [showAudioPanel, setShowAudioPanel] = useState(false);
  const [chatText, setChatText] = useState('');
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [newPasscode, setNewPasscode] = useState('');

  // Refs for WebRTC & Web Audio
  const pcsRef = useRef({});
  const dcsRef = useRef({});
  const rawMicStreamRef = useRef(null);
  const processedStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const analyserRef = useRef(null);
  const prevPeersRef = useRef([]);
  const chatEndRef = useRef(null);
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
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (mobileTab === 'chat') setUnreadCount(0);
  }, [mobileTab]);

  // Apply mic track enabled & GainNode live
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = effectiveMicLive ? micGainPct / 100 : 0;
    }
    const stream = processedStreamRef.current;
    if (stream) {
      stream.getAudioTracks().forEach((tr) => {
        tr.enabled = effectiveMicLive;
      });
    }
  }, [effectiveMicLive, micGainPct]);

  // Push-to-talk Spacebar listener
  useEffect(() => {
    if (!inRoom || !pushToTalk) {
      setPttDown(false);
      return undefined;
    }
    const down = (e) => {
      if (e.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName)) {
        e.preventDefault();
        setPttDown(true);
      }
    };
    const up = (e) => {
      if (e.code === 'Space') {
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
  }, [inRoom, pushToTalk]);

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
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Tarayıcın mikrofon erişimini desteklemiyor.');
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
        const raw = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: overrideDeviceId ? { exact: overrideDeviceId } : undefined,
            noiseSuppression: opts.noiseSuppression,
            echoCancellation: opts.echoCancellation,
            autoGainControl: opts.autoGainControl,
          },
        });

        if (rawMicStreamRef.current) {
          rawMicStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(raw);
        const gainNode = ctx.createGain();
        gainNode.gain.value = !muted && !deafened ? micGainPct / 100 : 0;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        const dest = ctx.createMediaStreamDestination();

        source.connect(gainNode);
        gainNode.connect(analyser);
        gainNode.connect(dest);

        rawMicStreamRef.current = raw;
        processedStreamRef.current = dest.stream;
        audioCtxRef.current = ctx;
        gainNodeRef.current = gainNode;
        analyserRef.current = analyser;

        setMicPermission('granted');
        setMuted(false);
        attachLocalTrackToPeers(dest.stream);

        try {
          const devs = await navigator.mediaDevices.enumerateDevices();
          setAudioDevices(devs.filter((d) => d.kind === 'audioinput'));
        } catch {
          // ignore enumerateDevices error
        }
      } catch {
        setMicPermission('denied');
        setError('Mikrofon izni verilmedi. Tarayıcı adres çubuğundan izin verebilirsin.');
      }
    },
    [
      selectedDeviceId,
      noiseSuppression,
      echoCancellation,
      autoGainControl,
      muted,
      deafened,
      micGainPct,
      attachLocalTrackToPeers,
    ]
  );

  // Live VU meter + self voice-activity detection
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

  const sendSignal = useCallback(async (toPeerId, signalType, payload) => {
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
      // ignore transient signal errors
    }
  }, []);

  const appendChat = useCallback((msg) => {
    setMessages((prev) => [...prev.slice(-90), msg]);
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
          if (parsed?.type === 'chat' && parsed.text) {
            appendChat({
              id: `${Date.now()}-${Math.random()}`,
              fromPeerId: remotePeerId,
              author: parsed.author || remoteName || 'Misafir',
              text: String(parsed.text).slice(0, 500),
              ts: Date.now(),
              self: false,
            });
          } else if (parsed?.type === 'react' && parsed.emoji) {
            appendChat({
              id: `${Date.now()}-${Math.random()}`,
              fromPeerId: remotePeerId,
              author: parsed.author || remoteName || 'Misafir',
              text: parsed.emoji,
              isReaction: true,
              ts: Date.now(),
              self: false,
            });
          }
        } catch {
          // ignore malformed chat packet
        }
      };
    },
    [appendChat]
  );

  const ensurePeerConnection = useCallback(
    async (remotePeer, shouldInitiate) => {
      const rpId = remotePeer.peerId;
      if (pcsRef.current[rpId]) return pcsRef.current[rpId];

      const pc = new RTCPeerConnection(ICE_CONFIG);
      pcsRef.current[rpId] = pc;

      // Add local audio if granted, otherwise add recvonly transceiver so audio still flows!
      const localStream = processedStreamRef.current;
      const localTrack = localStream?.getAudioTracks()?.[0];
      if (localTrack) {
        pc.addTrack(localTrack, localStream);
      } else {
        pc.addTransceiver('audio', { direction: 'sendrecv' });
      }

      pc.ontrack = (ev) => {
        const stream = ev.streams?.[0] || new MediaStream([ev.track]);
        setRemoteStreams((prev) => ({ ...prev, [rpId]: stream }));
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(rpId, 'ice', ev.candidate);
        }
      };

      pc.onnegotiationneeded = async () => {
        try {
          if (pc.signalingState !== 'stable') return;
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          sendSignal(rpId, 'offer', pc.localDescription);
        } catch {
          // ignore negotiation race
        }
      };

      pc.onconnectionstatechange = () => {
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

      return pc;
    },
    [sendSignal, wireDataChannel]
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
      pcsRef.current = {};
      stopMicrophone();
      setRemoteStreams({});
      setRemoteSpeaking({});
      setPeers([]);
      prevPeersRef.current = [];
      setMessages([]);
      setInRoom(false);
      setRoomCode('');
    },
    [stopMicrophone]
  );

  // Poll loop while in room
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
          if (data?.kicked) {
            setError(data.error || 'Odadan çıkarıldın.');
            cleanupRoom(false);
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

        const spMap = {};
        nextPeers.forEach((p) => {
          spMap[p.peerId] = Boolean(p.speaking && !p.muted);
        });
        setRemoteSpeaking(spMap);

        // Close departed peer connections
        Object.keys(pcsRef.current).forEach((id) => {
          if (!nextIds.has(id)) {
            try {
              pcsRef.current[id].close();
            } catch {
              // ignore
            }
            delete pcsRef.current[id];
            delete dcsRef.current[id];
            setRemoteStreams((prev) => {
              const copy = { ...prev };
              delete copy[id];
              return copy;
            });
          }
        });

        // Connect to new peers (lexicographically smaller peerId initiates)
        for (const p of nextPeers) {
          if (!pcsRef.current[p.peerId]) {
            const shouldInit = st.peerId < p.peerId;
            await ensurePeerConnection(p, shouldInit);
          }
        }

        // Handle incoming signals
        const sigs = Array.isArray(data.signals) ? data.signals : [];
        for (const sig of sigs) {
          if (sig.signalType === 'kicked') {
            setError('Oda kurucusu tarafından odadan çıkarıldın.');
            cleanupRoom(false);
            return;
          }
          const fromId = sig.fromPeerId;
          if (!fromId) continue;
          let pc = pcsRef.current[fromId];
          if (!pc && sig.signalType === 'offer') {
            pc = await ensurePeerConnection({ peerId: fromId, name: sig.fromName || 'Misafir' }, false);
          }
          if (!pc) continue;
          if (sig.signalType === 'offer' && sig.payload) {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendSignal(fromId, 'answer', pc.localDescription);
          } else if (sig.signalType === 'answer' && sig.payload) {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
            }
          } else if (sig.signalType === 'ice' && sig.payload) {
            pc.addIceCandidate(new RTCIceCandidate(sig.payload)).catch(() => {});
          }
        }
      } catch {
        // ignore transient poll errors
      }
    };

    tick();
    const id = setInterval(tick, 1800);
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
      clearInterval(id);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [inRoom, roomCode, ensurePeerConnection, sendSignal, cleanupRoom]);

  const handleJoinRoom = async (targetCode) => {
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
        if (data?.passcodeRequired) setShowPassInput(true);
        throw new Error(data?.error || 'Odaya girilemedi.');
      }
      setRoomInput(code);
      setRoomCode(code);
      setPeers(Array.isArray(data.peers) ? data.peers : []);
      prevPeersRef.current = Array.isArray(data.peers) ? data.peers : [];
      setIsHost(Boolean(data.isHost));
      setHostPeerId(data.hostPeerId || '');
      setRoomLocked(Boolean(data.roomLocked));
      setHasPasscode(Boolean(data.hasPasscode));
      setInRoom(true);
      if (soundFx) playTone('join');
    } catch (err) {
      setError(err?.message || 'Bağlantı hatası.');
    } finally {
      setJoining(false);
    }
  };

  const handleSendChat = (e) => {
    e?.preventDefault();
    const text = chatText.trim();
    if (!text) return;
    const packet = JSON.stringify({ type: 'chat', author: name.trim() || 'Misafir', text });
    Object.values(dcsRef.current).forEach((dc) => {
      if (dc.readyState === 'open') dc.send(packet);
    });
    appendChat({
      id: `${Date.now()}-${Math.random()}`,
      fromPeerId: peerId,
      author: name.trim() || 'Misafir',
      text,
      ts: Date.now(),
      self: true,
    });
    setChatText('');
  };

  const sendReaction = (emoji) => {
    const packet = JSON.stringify({ type: 'react', author: name.trim() || 'Misafir', emoji });
    Object.values(dcsRef.current).forEach((dc) => {
      if (dc.readyState === 'open') dc.send(packet);
    });
    appendChat({
      id: `${Date.now()}-${Math.random()}`,
      fromPeerId: peerId,
      author: name.trim() || 'Misafir',
      text: emoji,
      isReaction: true,
      ts: Date.now(),
      self: true,
    });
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

  const handleSavePasscode = async () => {
    if (!isHost) return;
    try {
      const res = await fetch('/api/voice-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'lock_room',
          peerId,
          roomCode,
          passcode: newPasscode.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setHasPasscode(Boolean(data.hasPasscode));
        setPasscodeInput(newPasscode.trim());
        setNewPasscode('');
      }
    } catch {
      // ignore
    }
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

  // LOBBY VIEW
  if (!inRoom) {
    return (
      <div
        className={`relative flex w-full flex-col items-center justify-center overflow-hidden bg-[#07080d] px-4 py-10 text-white ${
          embedded ? 'min-h-[560px] rounded-2xl border border-white/10' : 'min-h-[100dvh]'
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
                placeholder="Adın (ör. Lütfü)"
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
        embedded ? 'h-[680px] rounded-2xl border border-white/10' : 'h-[100dvh]'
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
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0c0e16]/90 px-3.5 py-2.5 backdrop-blur-xl sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
            <Headphones className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(roomCode).catch(() => {});
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 1600);
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3 py-1 font-mono text-xs font-semibold tracking-wider text-white hover:bg-white/10"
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
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25"
            title="Davet linkini kopyala"
          >
            {copiedLink ? <Check className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
            <span className="hidden sm:inline">{copiedLink ? 'Kopyalandı' : 'Davet'}</span>
          </button>
          {roomLocked && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
              <Lock className="h-3 w-3" />
            </span>
          )}
          {hasPasscode && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
              <KeyRound className="h-3 w-3" />
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/80">
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            <span>{participants.length}/8</span>
          </span>
          <button
            type="button"
            onClick={() => setShowAudioPanel((v) => !v)}
            aria-label="Ses Ayarları"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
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
            onClick={() => cleanupRoom(true)}
            aria-label="Odadan Ayrıl"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35"
          >
            <PhoneOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Çık</span>
          </button>
        </div>
      </header>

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
        {/* Voice Stage */}
        <section
          className={`flex min-h-0 flex-col overflow-y-auto p-4 sm:p-6 lg:col-span-7 ${
            mobileTab === 'voice' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Explicit Mic Permission Visual Callout (when mic not granted yet) */}
          {micPermission !== 'granted' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                  <Mic className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-emerald-200">
                    {micPermission === 'denied'
                      ? 'Mikrofon İzni Reddedildi'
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

                  {/* Status icons */}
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

                  {/* Per-user volume slider */}
                  {!p.self && (
                    <div className="mt-3 flex w-full items-center gap-1.5">
                      <Volume2 className="h-3 w-3 shrink-0 text-white/45" />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={vol}
                        onChange={(e) =>
                          setPeerVolumes((prev) => ({
                            ...prev,
                            [p.peerId]: Number(e.target.value),
                          }))
                        }
                        className="h-1 w-full cursor-pointer accent-emerald-400"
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
              P2P · Kayıtsız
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
                    {m.text}
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Emoji quick bar + input */}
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
            <form onSubmit={handleSendChat} className="flex gap-2">
              <input
                type="text"
                maxLength={500}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Mesaj yaz..."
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
          <div className="absolute right-3 bottom-3 z-30 w-[calc(100%-1.5rem)] max-w-sm rounded-3xl border border-white/15 bg-[#0e1018]/95 p-5 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Settings2 className="h-4 w-4 text-emerald-400" />
                <span>Ses &amp; Mikrofon Ayarları</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAudioPanel(false)}
                className="cursor-pointer rounded-full p-1 text-white/50 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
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
                  className="mt-1 h-1.5 w-full cursor-pointer accent-emerald-400"
                />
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
                  className="mt-1 h-1.5 w-full cursor-pointer accent-sky-400"
                />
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

              {/* Device Selector */}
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

              {/* Host Controls */}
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
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      maxLength={32}
                      value={newPasscode}
                      onChange={(e) => setNewPasscode(e.target.value)}
                      placeholder={hasPasscode ? 'Yeni şifre (boş=kaldır)' : 'Oda şifresi koy'}
                      className="min-w-0 flex-1 rounded-xl border border-white/12 bg-black/40 px-3 py-1.5 text-[11px] text-white"
                    />
                    <button
                      type="button"
                      onClick={handleSavePasscode}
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

      {/* Bottom Control Dock (Discord style) */}
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#0c0e16]/95 px-3 py-2.5 backdrop-blur-xl sm:px-6">
        {/* Mic VU indicator pill */}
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

        {/* Center Main Audio Controls */}
        <div className="mx-auto flex items-center gap-2 sm:mx-0">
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
                {pushToTalk ? (pttDown ? 'Konuşuyor' : 'Boşluk Tuşu') : muted ? 'Sessiz' : 'Açık'}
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
            title="Bas-Konuş (Boşluk Tuşu)"
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
              pushToTalk
                ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            <Radio className="h-4 w-4" />
            <span className="hidden md:inline">Bas-Konuş</span>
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
        </div>

        <div className="hidden text-[11px] text-white/45 sm:block">
          {noiseSuppression ? 'Gürültü Azaltma Açık' : 'Ham Ses'}
        </div>
      </footer>
    </div>
  );
}
