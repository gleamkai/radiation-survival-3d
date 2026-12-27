// Save/Continue (localStorage) & Fast Online P2P Multiplayer (PeerJS WebRTC + Same-Browser Fast Channel)
const SaveSystem = (() => {
  const KEY = 'rad_island_3d_save_v2';

  function hasSave() {
    try {
      return !!localStorage.getItem(KEY);
    } catch {
      return false;
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  function save(data) {
    try {
      const payload = { ...data, savedAt: Date.now() };
      localStorage.setItem(KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {}
  }

  function getSummaryText() {
    const s = load();
    if (!s) return '';
    const diffNames = { easy: '쉬움', normal: '보통', hard: '어려움' };
    const modeName = s.playMode === 'coop' ? '2P 협동' : '1P 솔로';
    const mins = Math.floor((s.gameTime || 0) / 60);
    const secs = Math.floor((s.gameTime || 0) % 60);
    const craftedCnt = (s.craftedWeapons || []).filter(Boolean).length;
    const coresDone = (s.cityCoreAlive ? 0 : 1) + (s.labCoreAlive ? 0 : 1);
    return `${modeName} · ${diffNames[s.diff] || '보통'} · ${mins}분 ${secs}초 · 무기 ${craftedCnt}/12 · 오염원 ${coresDone}/2`;
  }

  return { hasSave, load, save, clear, getSummaryText };
})();

const OnlineNet = (() => {
  const PREFIX = 'radisland3d-room-';
  // Ultra-fast anycast STUN config (Cloudflare Seoul edge + Google STUN + pre-gathered ICE pool!)
  const PEER_OPTIONS = {
    debug: 0,
    config: {
      iceCandidatePoolSize: 6,
      iceServers: [
        { urls: 'stun:stun.cloudflare.com:3478' },
        { urls: 'stun:stun.l.google.com:19302' },
      ],
    },
  };

  let peer = null;
  let warmGuestPeer = null; // Pre-connected signaling peer to skip 2~4s handshake on join!
  let conn = null;
  let localBC = null; // Instant 0.05s BroadcastChannel if 2 tabs on same browser
  let bcConnected = false;
  let role = null; // 'host' | 'guest' | null
  let roomCode = '';
  let connectTimer = null;

  function clearTimer() {
    if (connectTimer) {
      clearTimeout(connectTimer);
      connectTimer = null;
    }
  }

  function prewarm() {
    if (typeof window.Peer === 'undefined') return;
    if (warmGuestPeer && !warmGuestPeer.destroyed) return;
    try {
      const p = new window.Peer(undefined, PEER_OPTIONS);
      p.on('error', () => {
        if (warmGuestPeer === p) warmGuestPeer = null;
      });
      warmGuestPeer = p;
    } catch {}
  }

  function cleanup() {
    clearTimer();
    if (localBC) {
      if (bcConnected && role) {
        try { localBC.postMessage({ _from: role, _ctrl: 'leave' }); } catch {}
      }
      try { localBC.close(); } catch {}
      localBC = null;
    }
    bcConnected = false;
    if (conn) {
      try { conn.close(); } catch {}
      conn = null;
    }
    if (peer) {
      try { peer.destroy(); } catch {}
      peer = null;
    }
    role = null;
    roomCode = '';
  }

  function generateCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function hostRoom({ onStatus, onReady, onGuestJoin, onData, onClose, onError }) {
    cleanup();
    if (warmGuestPeer) {
      try { warmGuestPeer.destroy(); } catch {}
      warmGuestPeer = null;
    }
    if (typeof window.Peer === 'undefined') {
      if (onError) onError('PeerJS 라이브러리를 불러오지 못했습니다.');
      return;
    }
    role = 'host';
    roomCode = generateCode();
    if (onStatus) onStatus('⏳ 1/2 온라인 방 서버 접속 중...');

    // Also listen on same-browser BroadcastChannel for instant local-tab testing!
    if (typeof window.BroadcastChannel !== 'undefined') {
      try {
        localBC = new BroadcastChannel(PREFIX + roomCode);
        localBC.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg._from === 'host') return;
          if (msg._ctrl === 'join') {
            bcConnected = true;
            localBC.postMessage({ _from: 'host', _ctrl: 'ack' });
            if (onGuestJoin) onGuestJoin();
          } else if (msg._ctrl === 'leave') {
            bcConnected = false;
            if (onClose) onClose();
          } else if (bcConnected && onData) {
            onData(msg);
          }
        };
      } catch {}
    }

    try {
      peer = new window.Peer(PREFIX + roomCode, PEER_OPTIONS);
    } catch (err) {
      if (onError) onError('온라인 방 생성 실패: ' + err.message);
      cleanup();
      return;
    }

    connectTimer = setTimeout(() => {
      if (peer && !peer.open) {
        if (onError) onError('서버 응답이 지연되고 있습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.');
        cleanup();
      }
    }, 9000);

    peer.on('open', () => {
      clearTimer();
      if (onReady) onReady(roomCode);
    });

    peer.on('connection', (incoming) => {
      if ((conn && conn.open) || bcConnected) {
        incoming.close();
        return;
      }
      conn = incoming;
      conn.on('open', () => {
        if (onGuestJoin) onGuestJoin();
      });
      conn.on('data', (d) => {
        if (onData) onData(d);
      });
      conn.on('close', () => {
        conn = null;
        if (onClose) onClose();
      });
      conn.on('error', () => {
        conn = null;
        if (onClose) onClose();
      });
    });

    peer.on('error', (err) => {
      clearTimer();
      if (err && err.type === 'unavailable-id') {
        // Rare random 4-digit collision -> auto-retry immediately with a new code!
        hostRoom({ onStatus, onReady, onGuestJoin, onData, onClose, onError });
        return;
      }
      if (onError) onError('온라인 연결 오류: ' + (err.type || err.message || '서버 접속 불가'));
    });
  }

  function joinRoom(code, { onStatus, onConnected, onData, onClose, onError }, attempt = 1) {
    cleanup();
    if (typeof window.Peer === 'undefined') {
      if (onError) onError('PeerJS 라이브러리를 불러오지 못했습니다.');
      return;
    }
    const cleanCode = String(code || '').replace(/[^0-9]/g, '').trim();
    if (!cleanCode) {
      if (onError) onError('4자리 숫자 방 코드를 입력해 주세요.');
      return;
    }
    role = 'guest';
    roomCode = cleanCode;
    let settled = false;

    if (onStatus) onStatus(`⏳ 1/3 방 [${cleanCode}] 찾는 중...`);

    // Fast Path: Check if Host is in another tab on the same browser (~0.05s!)
    if (typeof window.BroadcastChannel !== 'undefined') {
      try {
        localBC = new BroadcastChannel(PREFIX + cleanCode);
        localBC.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg._from === 'guest') return;
          if (msg._ctrl === 'ack' && !settled) {
            settled = true;
            bcConnected = true;
            clearTimer();
            if (peer) { try { peer.destroy(); } catch {} peer = null; }
            if (onConnected) onConnected(cleanCode);
          } else if (bcConnected && onData) {
            onData(msg);
          }
        };
        localBC.postMessage({ _from: 'guest', _ctrl: 'join' });
      } catch {}
    }

    // Standard WebRTC P2P path (reuse pre-warmed signaling peer if ready to skip 2~4s handshake!)
    const useWarm = attempt === 1 && warmGuestPeer && !warmGuestPeer.destroyed && !warmGuestPeer.disconnected;
    if (useWarm) {
      peer = warmGuestPeer;
      warmGuestPeer = null;
    } else {
      try {
        peer = new window.Peer(undefined, PEER_OPTIONS);
      } catch (err) {
        if (!settled) {
          if (onError) onError('온라인 접속 실패: ' + err.message);
          cleanup();
        }
        return;
      }
    }

    connectTimer = setTimeout(() => {
      if (settled) return;
      if (attempt < 2) {
        if (onStatus) onStatus(`🔄 빠른 재연결 시도 중... (방 [${cleanCode}])`);
        joinRoom(cleanCode, { onStatus, onConnected, onData, onClose, onError }, attempt + 1);
      } else {
        if (onError) {
          onError(`방 [${cleanCode}] 연결 시간이 초과되었습니다. ① 방 코드가 맞는지 ② 호스트가 방을 열어뒀는지 ③ 같은 Wi-Fi인지 확인 후 다시 눌러주세요!`);
        }
        cleanup();
      }
    }, 7500);

    function openDataChannel() {
      if (settled || !peer || peer.destroyed) return;
      if (onStatus) onStatus(`⏳ 2/3 방 [${cleanCode}]에 P2P 직통 연결 중...`);
      conn = peer.connect(PREFIX + cleanCode, {
        reliable: true,
        serialization: 'json',
      });

      conn.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimer();
        if (localBC) { try { localBC.close(); } catch {} localBC = null; }
        if (onConnected) onConnected(cleanCode);
      });

      conn.on('data', (d) => {
        if (onData) onData(d);
      });

      conn.on('close', () => {
        conn = null;
        if (onClose) onClose();
      });

      conn.on('error', (err) => {
        if (!settled) {
          clearTimer();
          if (onError) onError('방 참가 오류: ' + (err.type || err.message || '방을 찾을 수 없습니다.'));
          cleanup();
        }
      });
    }

    if (peer.open) {
      openDataChannel();
    } else {
      peer.on('open', openDataChannel);
    }

    peer.on('error', (err) => {
      if (settled) return;
      clearTimer();
      const friendly = err && err.type === 'peer-unavailable'
        ? `방 코드 [${cleanCode}]를 찾을 수 없습니다! 호스트가 방을 먼저 열었는지 확인해 주세요.`
        : '네트워크 연결 오류 (' + (err.type || '오류') + '). 다시 시도해 주세요.';
      if (onError) onError(friendly);
      cleanup();
    });
  }

  function send(data) {
    if (bcConnected && localBC) {
      try { localBC.postMessage({ ...data, _from: role }); } catch {}
      return;
    }
    if (conn && conn.open) {
      try { conn.send(data); } catch {}
    }
  }

  return {
    prewarm,
    hostRoom,
    joinRoom,
    send,
    disconnect: cleanup,
    getRole: () => role,
    getRoomCode: () => roomCode,
    isConnected: () => bcConnected || !!(conn && conn.open),
  };
})();
