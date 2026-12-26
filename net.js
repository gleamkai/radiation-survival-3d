// Save/Continue (localStorage) & Online P2P Multiplayer (PeerJS WebRTC)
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
  let peer = null;
  let conn = null;
  let role = null; // 'host' | 'guest' | null
  let roomCode = '';

  function cleanup() {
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

  function hostRoom({ onReady, onGuestJoin, onData, onClose, onError }) {
    cleanup();
    if (typeof window.Peer === 'undefined') {
      if (onError) onError('PeerJS 라이브러리를 불러오지 못했습니다.');
      return;
    }
    role = 'host';
    roomCode = generateCode();
    try {
      peer = new window.Peer(PREFIX + roomCode);
    } catch (err) {
      if (onError) onError('온라인 방 생성 실패: ' + err.message);
      cleanup();
      return;
    }

    peer.on('open', () => {
      if (onReady) onReady(roomCode);
    });

    peer.on('connection', (incoming) => {
      if (conn && conn.open) {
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
    });

    peer.on('error', (err) => {
      if (onError) onError('온라인 연결 오류: ' + (err.type || err.message || '서버 접속 불가'));
    });
  }

  function joinRoom(code, { onConnected, onData, onClose, onError }) {
    cleanup();
    if (typeof window.Peer === 'undefined') {
      if (onError) onError('PeerJS 라이브러리를 불러오지 못했습니다.');
      return;
    }
    const cleanCode = String(code || '').trim();
    if (!cleanCode) {
      if (onError) onError('4자리 방 코드를 입력해 주세요.');
      return;
    }
    role = 'guest';
    roomCode = cleanCode;
    try {
      peer = new window.Peer();
    } catch (err) {
      if (onError) onError('온라인 접속 실패: ' + err.message);
      cleanup();
      return;
    }

    peer.on('open', () => {
      conn = peer.connect(PREFIX + cleanCode, { reliable: false });
      conn.on('open', () => {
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
        if (onError) onError('방 참가 오류: ' + (err.type || err.message || '방을 찾을 수 없습니다.'));
      });
    });

    peer.on('error', (err) => {
      if (onError) onError('방을 찾을 수 없거나 네트워크 연결이 불안정합니다. (' + (err.type || '오류') + ')');
    });
  }

  function send(data) {
    if (conn && conn.open) {
      try { conn.send(data); } catch {}
    }
  }

  return {
    hostRoom,
    joinRoom,
    send,
    disconnect: cleanup,
    getRole: () => role,
    getRoomCode: () => roomCode,
    isConnected: () => !!(conn && conn.open),
  };
})();
