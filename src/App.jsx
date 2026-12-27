import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabaseClient';

function OrbitEmblem({ compact = false }) {
  return (
    <div className="orbit-wrap" style={compact ? { transform: 'scale(0.84)' } : undefined}>
      <div className="orbit-ring-outer" />
      <div className="orbit-ring-inner">
        <span className="orbit-dot" />
      </div>
      <div className="orbit-core">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
        <span style={{ fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.2em' }}>RTG</span>
      </div>
    </div>
  );
}

function GoldWaveBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let width = 0;
    let height = 0;
    let spacing = 30;
    let time = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spacing = width < 640 ? 24 : 30;
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const cols = Math.ceil(width / spacing) + 2;
      const rows = Math.ceil(height / spacing) + 2;

      for (let r = -1; r < rows; r++) {
        for (let c = -1; c < cols; c++) {
          const baseX = c * spacing;
          const baseY = r * spacing;

          const w1 = Math.sin(c * 0.24 + r * 0.14 + time * 1.15);
          const w2 = Math.cos(c * 0.12 - r * 0.22 + time * 0.8);
          const w3 = Math.sin((c + r) * 0.1 + time * 0.55);
          const wave = (w1 + w2 * 0.75 + w3 * 0.45) / 2.2;

          const crest = Math.max(0, (wave + 1) * 0.5);
          const x = baseX + Math.cos(r * 0.2 + time * 0.7) * 1.8;
          const y = baseY + wave * 4.2;
          const radius = 0.8 + Math.pow(crest, 2.2) * 1.15;

          if (crest > 0.65) {
            const goldMix = (crest - 0.65) / 0.35;
            const alpha = 0.12 + goldMix * 0.28;
            const red = Math.round(180 + goldMix * 71);
            const green = Math.round(165 + goldMix * 26);
            const blue = Math.round(120 - goldMix * 84);
            ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(3)})`;
          } else {
            const alpha = 0.045 + crest * 0.1;
            ctx.fillStyle = `rgba(161, 161, 170, ${alpha.toFixed(3)})`;
          }

          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      time += 0.009;
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="gold-wave-canvas" aria-hidden="true" />;
}

function initials(tag = '') {
  const clean = tag.replace(/^RTG/i, '');
  return (clean.slice(0, 2) || tag.slice(0, 2)).toUpperCase();
}

function sanitizeScoreInput(raw) {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits === '') return '';
  const stripped = digits.replace(/^0+(?=\d)/, '');
  const num = Number(stripped);
  if (num > 40) return '40';
  return stripped;
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('tabla');
  const [activeRound, setActiveRound] = useState(1);

  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [finals, setFinals] = useState([]);

  const [showPlayersModal, setShowPlayersModal] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [editingMatch, setEditingMatch] = useState(null);
  const [editScore1, setEditScore1] = useState('');
  const [editScore2, setEditScore2] = useState('');

  const [editingFinal, setEditingFinal] = useState(null);
  const [finalScore1, setFinalScore1] = useState('');
  const [finalScore2, setFinalScore2] = useState('');

  const [newPlayerTag, setNewPlayerTag] = useState('');
  const [newPlayerGameId, setNewPlayerGameId] = useState('');
  const [editingPlayerId, setEditingPlayerId] = useState(null);
  const [editingGameIdVal, setEditingGameIdVal] = useState('');

  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmInput, setConfirmInput] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(1);

  const showToast = useCallback((msg, type = 'gold') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const copyToClipboard = useCallback(
    async (text, successMsg = 'Copiado al portapapeles') => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(successMsg, 'success');
      } catch {
        // Fallback for older browsers / restricted contexts
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try {
          document.execCommand('copy');
          showToast(successMsg, 'success');
        } catch {
          showToast('No se pudo copiar automáticamente', 'error');
        }
        ta.remove();
      }
    },
    [showToast]
  );

  // Roulette state & refs
  const rouletteCanvasRef = useRef(null);
  const wheelRotationRef = useRef(0);
  const spinAnimRef = useRef(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [pointerPulse, setPointerPulse] = useState(false);
  const [roulettePendingFirstId, setRoulettePendingFirstId] = useState(null);
  const roulettePendingRef = useRef(null);
  const [rouletteLastPicked, setRouletteLastPicked] = useState('—');

  useEffect(() => {
    roulettePendingRef.current = roulettePendingFirstId;
  }, [roulettePendingFirstId]);

  useEffect(() => {
    return () => {
      if (spinAnimRef.current) {
        cancelAnimationFrame(spinAnimRef.current);
      }
    };
  }, []);

  const loadData = useCallback(
    async (userId) => {
      const [profRes, plsRes, mtsRes, finRes] = await Promise.all([
        supabase.from('profiles').select('username, role').eq('id', userId).single(),
        supabase.from('players').select('*').order('tag'),
        supabase.from('matches').select('*').order('round').order('id'),
        supabase.from('finals').select('*').order('id'),
      ]);

      if (profRes.data) setProfile(profRes.data);
      if (plsRes.data) setPlayers(plsRes.data);
      if (mtsRes.data) setMatches(mtsRes.data);
      if (finRes.data) setFinals(finRes.data);

      const firstError = plsRes.error || mtsRes.error || finRes.error || profRes.error;
      if (firstError) {
        showToast(`Error al cargar datos: ${firstError.message}`, 'error');
      }
    },
    [showToast]
  );

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      setSession(s);
      if (s?.user) await loadData(s.user.id);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_e, s) => {
      setSession(s);
      if (s?.user) await loadData(s.user.id);
      else setProfile(null);
    });

    return () => subscription.unsubscribe();
  }, [loadData]);

  // Supabase Realtime subscription for live updates across all clients
  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) return;

    let reloadTimer = null;
    const scheduleReload = () => {
      if (reloadTimer) clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        loadData(userId);
      }, 220);
    };

    const channel = supabase
      .channel('rtg-torneo-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'finals' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, scheduleReload)
      .subscribe();

    return () => {
      if (reloadTimer) clearTimeout(reloadTimer);
      supabase.removeChannel(channel);
    };
  }, [session?.user?.id, loadData]);

  // Close any open modal with ESC
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setConfirmDialog(null);
        setConfirmInput('');
        setShowPlayersModal(false);
        setSelectedPlayer(null);
        setEditingMatch(null);
        setEditingFinal(null);
        setEditingPlayerId(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const isAdmin = profile?.role === 'admin';

  const isCurrentUser = useCallback(
    (tag) => {
      if (!profile?.username || !tag) return false;
      return profile.username.trim().toLowerCase() === tag.trim().toLowerCase();
    },
    [profile]
  );

  const playerMap = useMemo(() => {
    const m = {};
    players.forEach((p) => {
      m[p.id] = p.tag;
    });
    return m;
  }, [players]);

  const playerObjMap = useMemo(() => {
    const m = {};
    players.forEach((p) => {
      m[p.id] = p;
    });
    return m;
  }, [players]);

  const standings = useMemo(() => {
    const map = {};
    players.forEach((p) => {
      map[p.id] = {
        id: p.id,
        tag: p.tag,
        game_id: p.game_id || '',
        pj: 0,
        v: 0,
        d: 0,
        bf: 0,
        bc: 0,
        pts: 0,
        history: [],
      };
    });

    matches.forEach((m) => {
      const p1 = map[m.player1_id];
      const p2 = map[m.player2_id];
      const isBye = Boolean(m.is_bye || !m.player2_id);

      if (isBye && p1) {
        p1.pj += 1;
        p1.v += 1;
        p1.pts += 3;
        p1.history.push({ round: m.round, vs: 'BYE (Pase automático)', res: 'V', score: '+3 pts' });
        return;
      }

      if (!m.played) return;

      const s1 = Number(m.kills1 ?? 0);
      const s2 = Number(m.kills2 ?? 0);

      if (p1 && p2) {
        p1.pj += 1;
        p2.pj += 1;
        p1.bf += s1;
        p1.bc += s2;
        p2.bf += s2;
        p2.bc += s1;
        if (s1 >= s2) {
          p1.v += 1;
          p1.pts += 3;
          p2.d += 1;
          p1.history.push({ round: m.round, vs: p2.tag, res: 'V', score: `${s1} - ${s2}` });
          p2.history.push({ round: m.round, vs: p1.tag, res: 'D', score: `${s2} - ${s1}` });
        } else {
          p2.v += 1;
          p2.pts += 3;
          p1.d += 1;
          p2.history.push({ round: m.round, vs: p1.tag, res: 'V', score: `${s2} - ${s1}` });
          p1.history.push({ round: m.round, vs: p2.tag, res: 'D', score: `${s1} - ${s2}` });
        }
      }
    });

    return Object.values(map)
      .map((r) => ({ ...r, dif: r.bf - r.bc }))
      .sort((a, b) => b.pts - a.pts || b.dif - a.dif || b.bf - a.bf || a.tag.localeCompare(b.tag));
  }, [players, matches]);

  const roundProgressMap = useMemo(() => {
    const prog = {};
    [1, 2, 3, 4].forEach((r) => {
      const list = matches.filter((m) => Number(m.round) === r);
      const done = list.filter((m) => m.is_bye || !m.player2_id || m.played).length;
      prog[r] = { total: list.length, done, pending: Math.max(0, list.length - done) };
    });
    return prog;
  }, [matches]);

  const roundMatches = useMemo(
    () => matches.filter((m) => Number(m.round) === Number(activeRound)),
    [matches, activeRound]
  );

  const round1Matches = useMemo(() => matches.filter((m) => Number(m.round) === 1), [matches]);

  const assignedRound1Ids = useMemo(() => {
    const set = new Set();
    round1Matches.forEach((m) => {
      if (m.player1_id) set.add(m.player1_id);
      if (m.player2_id) set.add(m.player2_id);
    });
    return set;
  }, [round1Matches]);

  const rouletteRemaining = useMemo(
    () => players.filter((p) => !assignedRound1Ids.has(p.id) && p.id !== roulettePendingFirstId),
    [players, assignedRound1Ids, roulettePendingFirstId]
  );

  // Draw HTML5 Canvas Roulette Wheel
  const drawRouletteCanvas = useCallback((items) => {
    const canvas = rouletteCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const size = Math.max(260, Math.min(rect.width || 330, 350));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 8;

    ctx.clearRect(0, 0, size, size);

    if (items.length === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0B0B10';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.7)';
      ctx.stroke();

      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 15px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SORTEO LISTO', cx, cy);
      return;
    }

    const arc = (Math.PI * 2) / items.length;
    const colors = ['#111118', '#1a1a24', '#221c12', '#151520'];
    const rotation = wheelRotationRef.current;

    items.forEach((p, i) => {
      const start = rotation + i * arc;
      const end = start + arc;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + arc / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FDE68A';
      ctx.font = items.length > 8 ? '700 12px Inter, system-ui, sans-serif' : '700 13px Inter, system-ui, sans-serif';
      const shortName = p.tag.length > 13 ? `${p.tag.slice(0, 12)}…` : p.tag;
      ctx.fillText(shortName, r - 14, 4);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fillStyle = '#050507';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FBBF24';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 10.5px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RTG', cx, cy);
  }, []);

  useEffect(() => {
    if (activeTab === 'ruleta') {
      drawRouletteCanvas(rouletteRemaining);
      const handleResize = () => drawRouletteCanvas(rouletteRemaining);
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }
  }, [activeTab, rouletteRemaining, drawRouletteCanvas]);

  const triggerPointerPulse = () => {
    setPointerPulse(false);
    setTimeout(() => setPointerPulse(true), 10);
    setTimeout(() => setPointerPulse(false), 1400);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    const clean = username.trim().toLowerCase();
    const email = clean.includes('@') ? clean : `${clean}@rtg.local`;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setAuthError('Usuario o contraseña incorrectos.');
    else showToast('Sesión iniciada correctamente', 'success');
  };

  const handleAddPlayer = async (e) => {
    e.preventDefault();
    const tag = newPlayerTag.trim();
    const gameId = newPlayerGameId.trim();
    if (!isAdmin || !tag) return;
    const { error } = await supabase
      .from('players')
      .insert({ tag, game_id: gameId || null, active: true });
    if (error) {
      setFeedback(error.message);
      showToast(error.message, 'error');
    } else {
      const hasTag = /^RTG/i.test(tag);
      setNewPlayerTag('');
      setNewPlayerGameId('');
      setFeedback(`Jugador ${tag} agregado.`);
      showToast(
        hasTag ? `${tag} agregado al torneo` : `${tag} agregado (recuerda el tag RTG)`,
        hasTag ? 'success' : 'gold'
      );
      await loadData(session.user.id);
    }
  };

  const handleSaveGameId = async (player) => {
    if (!isAdmin) return;
    const val = editingGameIdVal.trim();
    const { error } = await supabase
      .from('players')
      .update({ game_id: val || null })
      .eq('id', player.id);
    if (error) {
      showToast(error.message, 'error');
    } else {
      setEditingPlayerId(null);
      setEditingGameIdVal('');
      showToast(`ID de ${player.tag} actualizado`, 'success');
      await loadData(session.user.id);
    }
  };

  const handleDeletePlayer = async (player) => {
    if (!isAdmin) return;
    const { error } = await supabase.from('players').delete().eq('id', player.id);
    if (error) {
      setFeedback(error.message);
      showToast(error.message, 'error');
    } else {
      if (roulettePendingFirstId === player.id) setRoulettePendingFirstId(null);
      setFeedback(`${player.tag} eliminado.`);
      showToast(`${player.tag} eliminado`);
      await loadData(session.user.id);
    }
  };

  const executeGenerateSwissRound = async () => {
    if (!isAdmin || players.length < 2 || roundMatches.length > 0) return;
    setSaving(true);
    setFeedback('');

    const playedPairs = new Set();
    const byeCounts = {};
    players.forEach((p) => {
      byeCounts[p.id] = 0;
    });

    matches.forEach((m) => {
      if (m.player1_id && m.player2_id) {
        playedPairs.add(`${m.player1_id}-${m.player2_id}`);
        playedPairs.add(`${m.player2_id}-${m.player1_id}`);
      } else if (m.player1_id && !m.player2_id) {
        byeCounts[m.player1_id] = (byeCounts[m.player1_id] || 0) + 1;
      }
    });

    const rankIds = standings.map((s) => s.id);
    let pool = [...players].sort((a, b) => rankIds.indexOf(a.id) - rankIds.indexOf(b.id));
    const rows = [];

    if (pool.length % 2 === 1) {
      const byePlayer = [...pool].sort((a, b) => (byeCounts[a.id] || 0) - (byeCounts[b.id] || 0))[0];
      pool = pool.filter((p) => p.id !== byePlayer.id);
      rows.push({
        round: activeRound,
        player1_id: byePlayer.id,
        player2_id: null,
        kills1: 0,
        kills2: 0,
        is_bye: true,
        played: true,
      });
    }

    const used = new Set();
    for (let i = 0; i < pool.length; i++) {
      const p1 = pool[i];
      if (used.has(p1.id)) continue;
      const opp =
        pool.find((p2) => p2.id !== p1.id && !used.has(p2.id) && !playedPairs.has(`${p1.id}-${p2.id}`)) ||
        pool.find((p2) => p2.id !== p1.id && !used.has(p2.id));
      if (!opp) continue;
      used.add(p1.id);
      used.add(opp.id);
      rows.push({
        round: activeRound,
        player1_id: p1.id,
        player2_id: opp.id,
        kills1: 0,
        kills2: 0,
        is_bye: false,
        played: false,
      });
    }

    const { error } = await supabase.from('matches').insert(rows);
    if (error) {
      setFeedback(error.message);
      showToast(error.message, 'error');
    } else {
      setFeedback(`Ronda ${activeRound} generada con ${rows.length} cruces.`);
      showToast(`Cruces suizos de Ronda ${activeRound} generados`, 'success');
      await loadData(session.user.id);
    }
    setSaving(false);
  };

  const handleGenerateSwissRound = () => {
    if (!isAdmin || players.length < 2 || roundMatches.length > 0) return;
    if (activeRound > 1) {
      const prev = roundProgressMap[activeRound - 1];
      if (prev && prev.pending > 0) {
        setConfirmDialog({
          title: `Ronda ${activeRound - 1} incompleta`,
          message: `Aún quedan ${prev.pending} duelo${prev.pending > 1 ? 's' : ''} pendiente${prev.pending > 1 ? 's' : ''} en la Ronda ${activeRound - 1}. Si generas la Ronda ${activeRound} ahora, los emparejamientos podrían cambiar al registrar esos resultados.`,
          confirmLabel: 'Generar de todos modos',
          danger: false,
          onConfirm: executeGenerateSwissRound,
        });
        return;
      }
    }
    executeGenerateSwissRound();
  };

  // Roulette actions (connected to Supabase round 1 matches)
  const handlePickedFromRoulette = async (pickedPlayer, remainingAfter) => {
    setRouletteLastPicked(pickedPlayer.tag);
    triggerPointerPulse();
    const pendingId = roulettePendingRef.current;

    if (!pendingId) {
      if (remainingAfter.length === 0) {
        setSaving(true);
        const { error } = await supabase.from('matches').insert({
          round: 1,
          player1_id: pickedPlayer.id,
          player2_id: null,
          kills1: 0,
          kills2: 0,
          is_bye: true,
          played: true,
        });
        setSaving(false);
        if (error) showToast(error.message, 'error');
        else {
          showToast(`${pickedPlayer.tag} recibe BYE automático (+3 pts)`, 'gold');
          await loadData(session.user.id);
        }
      } else {
        setRoulettePendingFirstId(pickedPlayer.id);
        showToast(`Seleccionado: ${pickedPlayer.tag} (gira para su rival)`, 'gold');
      }
      return;
    }

    const p1Tag = playerMap[pendingId] || 'Jugador';
    const rowsToInsert = [
      {
        round: 1,
        player1_id: pendingId,
        player2_id: pickedPlayer.id,
        kills1: 0,
        kills2: 0,
        is_bye: false,
        played: false,
      },
    ];

    let byePlayer = null;
    if (remainingAfter.length === 1) {
      byePlayer = remainingAfter[0];
      rowsToInsert.push({
        round: 1,
        player1_id: byePlayer.id,
        player2_id: null,
        kills1: 0,
        kills2: 0,
        is_bye: true,
        played: true,
      });
    }

    setSaving(true);
    const { error } = await supabase.from('matches').insert(rowsToInsert);
    setSaving(false);

    if (error) {
      showToast(error.message, 'error');
    } else {
      setRoulettePendingFirstId(null);
      showToast(`¡Duelo formado! ${p1Tag} vs ${pickedPlayer.tag}`, 'success');
      if (byePlayer) {
        setTimeout(() => {
          showToast(`${byePlayer.tag} queda impar y recibe BYE automático (+3 pts)`, 'gold');
        }, 450);
      }
      await loadData(session.user.id);
    }
  };

  const handleSpinRoulette = () => {
    if (!isAdmin || isSpinning || saving || rouletteRemaining.length === 0) return;
    setIsSpinning(true);

    const items = [...rouletteRemaining];
    const targetIdx = Math.floor(Math.random() * items.length);
    const arc = (Math.PI * 2) / items.length;
    const pointerAngle = -Math.PI / 2;
    const extraSpins = Math.PI * 2 * (5 + Math.floor(Math.random() * 2));
    const targetAngle = pointerAngle - (targetIdx * arc + arc / 2);
    const startRot = wheelRotationRef.current;
    const deltaAngle = ((targetAngle - startRot) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const finalRot = startRot + extraSpins + deltaAngle;
    const duration = 2400;
    const startTime = performance.now();

    const animate = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      wheelRotationRef.current = startRot + (finalRot - startRot) * eased;
      drawRouletteCanvas(items);
      if (t < 1) {
        spinAnimRef.current = requestAnimationFrame(animate);
      } else {
        spinAnimRef.current = null;
        setIsSpinning(false);
        const picked = items[targetIdx];
        const remainingAfter = items.filter((_, i) => i !== targetIdx);
        handlePickedFromRoulette(picked, remainingAfter);
      }
    };

    spinAnimRef.current = requestAnimationFrame(animate);
  };

  const executeAutoPairRound1 = async () => {
    if (!isAdmin || players.length < 2 || saving) return;
    setSaving(true);
    setFeedback('');

    const { error: delError } = await supabase.from('matches').delete().eq('round', 1);
    if (delError) {
      showToast(delError.message, 'error');
      setSaving(false);
      return;
    }

    const shuffled = [...players].sort(() => Math.random() - 0.5);
    const rows = [];
    for (let i = 0; i < shuffled.length; i += 2) {
      if (i + 1 < shuffled.length) {
        rows.push({
          round: 1,
          player1_id: shuffled[i].id,
          player2_id: shuffled[i + 1].id,
          kills1: 0,
          kills2: 0,
          is_bye: false,
          played: false,
        });
      } else {
        rows.push({
          round: 1,
          player1_id: shuffled[i].id,
          player2_id: null,
          kills1: 0,
          kills2: 0,
          is_bye: true,
          played: true,
        });
      }
    }

    const { error } = await supabase.from('matches').insert(rows);
    if (error) {
      showToast(error.message, 'error');
    } else {
      setRoulettePendingFirstId(null);
      setRouletteLastPicked('Sorteo completo');
      showToast('¡Ronda 1 sorteada por completo!', 'success');
      await loadData(session.user.id);
    }
    setSaving(false);
  };

  const handleAutoPairRound1 = () => {
    if (!isAdmin || players.length < 2 || saving) return;
    if (round1Matches.length > 0) {
      const playedCount = round1Matches.filter((m) => m.played && !m.is_bye && m.player2_id).length;
      setConfirmDialog({
        title: '¿Volver a sortear Ronda 1?',
        message:
          playedCount > 0
            ? `¡Atención! Ya hay ${playedCount} resultado(s) guardado(s) en la Ronda 1. Si sorteas de nuevo se borrarán todos los duelos y marcadores de la Ronda 1.`
            : 'Se borrarán los cruces actuales de la Ronda 1 para crear un sorteo completamente nuevo.',
        confirmLabel: 'Sí, re-sortear',
        danger: true,
        onConfirm: executeAutoPairRound1,
      });
      return;
    }
    executeAutoPairRound1();
  };

  const executeResetRoulette = async () => {
    if (!isAdmin || saving) return;
    setSaving(true);
    const { error } = await supabase.from('matches').delete().eq('round', 1);
    if (error) {
      showToast(error.message, 'error');
    } else {
      setRoulettePendingFirstId(null);
      setRouletteLastPicked('—');
      wheelRotationRef.current = 0;
      showToast('Ruleta y Ronda 1 reiniciadas', 'gold');
      await loadData(session.user.id);
    }
    setSaving(false);
  };

  const handleResetRoulette = () => {
    if (!isAdmin || saving) return;
    const playedCount = round1Matches.filter((m) => m.played && !m.is_bye && m.player2_id).length;
    setConfirmInput('');
    setConfirmDialog({
      title: '¿Reiniciar la Ruleta y Ronda 1?',
      message:
        playedCount > 0
          ? `¡Cuidado! Hay ${playedCount} resultado(s) ya capturado(s) en la Ronda 1. Esta acción eliminará todos los duelos y marcadores de la Ronda 1.`
          : 'Se eliminarán los cruces actuales de la Ronda 1 y todos los jugadores volverán a la ruleta.',
      confirmLabel: 'Sí, reiniciar',
      danger: true,
      onConfirm: executeResetRoulette,
    });
  };

  const executeResetActiveRound = async (roundNum) => {
    if (!isAdmin || saving) return;
    setSaving(true);
    const { error } = await supabase.from('matches').delete().eq('round', roundNum);
    if (error) {
      showToast(error.message, 'error');
    } else {
      if (roundNum === 1) {
        setRoulettePendingFirstId(null);
        setRouletteLastPicked('—');
        wheelRotationRef.current = 0;
      }
      showToast(`Ronda ${roundNum} reiniciada`, 'gold');
      await loadData(session.user.id);
    }
    setSaving(false);
  };

  const handleResetActiveRound = () => {
    if (!isAdmin || saving || roundMatches.length === 0) return;
    const roundNum = activeRound;
    const playedCount = roundMatches.filter((m) => m.played && !m.is_bye && m.player2_id).length;
    setConfirmInput('');
    setConfirmDialog({
      title: `¿Reiniciar Ronda ${roundNum}?`,
      message:
        playedCount > 0
          ? `¡Cuidado! Hay ${playedCount} resultado(s) ya registrado(s) en la Ronda ${roundNum}. Se borrarán todos los duelos y marcadores de esta ronda.`
          : `Se eliminarán todos los enfrentamientos actuales de la Ronda ${roundNum}.`,
      confirmLabel: `Sí, reiniciar R${roundNum}`,
      danger: true,
      onConfirm: () => executeResetActiveRound(roundNum),
    });
  };

  const executeResetTournament = async () => {
    if (!isAdmin || saving) return;
    setSaving(true);
    const { error: matchesError } = await supabase.from('matches').delete().gte('round', 1);
    if (matchesError) {
      showToast(`Error al limpiar rondas: ${matchesError.message}`, 'error');
      setSaving(false);
      return;
    }

    const { error: finalsError } = await supabase
      .from('finals')
      .update({
        player1_id: null,
        player2_id: null,
        kills1: 0,
        kills2: 0,
        played: false,
        updated_at: new Date().toISOString(),
      })
      .in('stage', ['semi1', 'semi2', 'third']);

    if (finalsError) {
      showToast(`Rondas limpiadas, pero hubo un error en Finales: ${finalsError.message}`, 'error');
    } else {
      showToast('Torneo reiniciado por completo. ¡Listo para uno nuevo!', 'success');
    }

    setRoulettePendingFirstId(null);
    setRouletteLastPicked('—');
    wheelRotationRef.current = 0;
    setActiveRound(1);
    setShowPlayersModal(false);
    await loadData(session.user.id);
    setSaving(false);
  };

  const handleResetTournament = () => {
    if (!isAdmin || saving) return;
    setConfirmInput('');
    setConfirmDialog({
      title: '¿Reiniciar Torneo Completo?',
      message:
        'Se borrarán TODAS las rondas (1 a 4), todos los resultados y se limpiarán las llaves de Finales. Los jugadores, sus game_id y las cuentas se conservan intactos.',
      requireText: 'REINICIAR',
      confirmLabel: 'Reiniciar todo',
      danger: true,
      onConfirm: executeResetTournament,
    });
  };

  const openEditMatch = (m) => {
    if (!isAdmin || m.is_bye || !m.player2_id) return;
    setEditingMatch(m);
    setEditScore1(m.played ? String(m.kills1 ?? 0) : '');
    setEditScore2(m.played ? String(m.kills2 ?? 0) : '');
  };

  const saveMatchScores = async (s1, s2, label) => {
    if (!isAdmin || !editingMatch) return;
    setSaving(true);
    const { error } = await supabase
      .from('matches')
      .update({ kills1: s1, kills2: s2, played: true })
      .eq('id', editingMatch.id);

    if (error) {
      setFeedback(error.message);
      showToast(error.message, 'error');
    } else {
      setFeedback(`Resultado guardado en Ronda ${editingMatch.round}.`);
      showToast(label || 'Resultado guardado y tabla actualizada', 'success');
      setEditingMatch(null);
      await loadData(session.user.id);
    }
    setSaving(false);
  };

  const handleSaveMatch = async (e) => {
    e.preventDefault();
    if (!isAdmin || !editingMatch) return;
    const s1 = editScore1 === '' ? 0 : Number(editScore1);
    const s2 = editScore2 === '' ? 0 : Number(editScore2);
    if (s1 === s2) {
      showToast('En 1v1 TDM no puede haber empate. Ingresa un ganador.', 'error');
      return;
    }
    await saveMatchScores(s1, s2);
  };

  // Share summaries for WhatsApp / Discord
  const handleCopyStandingsSummary = () => {
    const lines = [
      '🏆 *RTG — Torneo 1v1 TDM (3 Royal Pass)*',
      '📊 *Tabla de Posiciones*',
      '',
      ...standings.map((r, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`;
        const difStr = r.dif > 0 ? `+${r.dif}` : String(r.dif);
        return `${medal} ${r.tag} — ${r.pts} pts (${r.v}V-${r.d}D | DIF ${difStr})`;
      }),
    ];
    copyToClipboard(lines.join('\n'), 'Tabla copiada para WhatsApp/Discord');
  };

  const handleCopyRoundSummary = () => {
    if (roundMatches.length === 0) return;
    const lines = [
      `⚔️ *RTG — Ronda ${activeRound}*`,
      '',
      ...roundMatches.map((m, idx) => {
        if (m.is_bye || !m.player2_id) {
          return `⭐ ${playerMap[m.player1_id] || 'Jugador'} — BYE (+3 pts)`;
        }
        const p1 = playerMap[m.player1_id] || 'Jugador 1';
        const p2 = playerMap[m.player2_id] || 'Jugador 2';
        if (m.played) {
          return `${idx + 1}. ${p1} ${m.kills1} - ${m.kills2} ${p2}`;
        }
        return `${idx + 1}. ${p1} vs ${p2} (Pendiente)`;
      }),
    ];
    copyToClipboard(lines.join('\n'), `Ronda ${activeRound} copiada para WhatsApp/Discord`);
  };

  // Finals derived from standings + Supabase finals table
  const finalsBracket = useMemo(() => {
    const top = standings.slice(0, 4);
    const findFinalRow = (stageKey, index) => {
      const byStage = finals.find((f) => f.stage === stageKey);
      return byStage || finals[index] || null;
    };

    const getWinnerId = (row, p1Id, p2Id) => {
      if (!row?.played || !p1Id || !p2Id) return null;
      return Number(row.kills1 ?? 0) >= Number(row.kills2 ?? 0) ? p1Id : p2Id;
    };

    const dbSemi1 = findFinalRow('semi1', 0);
    const dbSemi2 = findFinalRow('semi2', 1);
    const dbThird = findFinalRow('third', 2);

    const s1p1 = top[0]?.id || dbSemi1?.player1_id || null;
    const s1p2 = top[3]?.id || dbSemi1?.player2_id || null;
    const semi1 = {
      key: 'semi1',
      title: 'Semifinal 1 (1.º vs 4.º)',
      subtitle: 'Ganador asegura el 1.er Royal Pass',
      row: dbSemi1,
      p1Id: s1p1,
      p2Id: s1p2,
      s1: dbSemi1?.played ? Number(dbSemi1.kills1 ?? 0) : null,
      s2: dbSemi1?.played ? Number(dbSemi1.kills2 ?? 0) : null,
      winnerId: getWinnerId(dbSemi1, s1p1, s1p2),
    };

    const s2p1 = top[1]?.id || dbSemi2?.player1_id || null;
    const s2p2 = top[2]?.id || dbSemi2?.player2_id || null;
    const semi2 = {
      key: 'semi2',
      title: 'Semifinal 2 (2.º vs 3.º)',
      subtitle: 'Ganador asegura el 2.do Royal Pass',
      row: dbSemi2,
      p1Id: s2p1,
      p2Id: s2p2,
      s1: dbSemi2?.played ? Number(dbSemi2.kills1 ?? 0) : null,
      s2: dbSemi2?.played ? Number(dbSemi2.kills2 ?? 0) : null,
      winnerId: getWinnerId(dbSemi2, s2p1, s2p2),
    };

    const semi1Loser =
      semi1.winnerId && semi1.p1Id && semi1.p2Id
        ? semi1.winnerId === semi1.p1Id
          ? semi1.p2Id
          : semi1.p1Id
        : null;
    const semi2Loser =
      semi2.winnerId && semi2.p1Id && semi2.p2Id
        ? semi2.winnerId === semi2.p1Id
          ? semi2.p2Id
          : semi2.p1Id
        : null;

    const tp1 = semi1Loser || dbThird?.player1_id || null;
    const tp2 = semi2Loser || dbThird?.player2_id || null;
    const third = {
      key: 'third',
      title: 'Duelo por el 3.er Royal Pass',
      subtitle: 'Perdedor SF1 vs Perdedor SF2',
      row: dbThird,
      p1Id: tp1,
      p2Id: tp2,
      s1: dbThird?.played ? Number(dbThird.kills1 ?? 0) : null,
      s2: dbThird?.played ? Number(dbThird.kills2 ?? 0) : null,
      winnerId: getWinnerId(dbThird, tp1, tp2),
    };

    return [semi1, semi2, third];
  }, [standings, finals]);

  const openEditFinal = (slot) => {
    if (!isAdmin || !slot.p1Id || !slot.p2Id) return;
    setEditingFinal(slot);
    setFinalScore1(slot.s1 !== null ? String(slot.s1) : '');
    setFinalScore2(slot.s2 !== null ? String(slot.s2) : '');
  };

  const saveFinalScores = async (s1, s2, label) => {
    if (!isAdmin || !editingFinal) return;
    setSaving(true);
    let error = null;
    if (editingFinal.row?.id) {
      const res = await supabase
        .from('finals')
        .update({
          player1_id: editingFinal.p1Id,
          player2_id: editingFinal.p2Id,
          kills1: s1,
          kills2: s2,
          played: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingFinal.row.id);
      error = res.error;
    } else {
      const res = await supabase.from('finals').insert({
        stage: editingFinal.key,
        player1_id: editingFinal.p1Id,
        player2_id: editingFinal.p2Id,
        kills1: s1,
        kills2: s2,
        played: true,
      });
      error = res.error;
    }

    if (error) {
      showToast(error.message, 'error');
    } else {
      showToast(label || 'Llave final actualizada', 'success');
      setEditingFinal(null);
      await loadData(session.user.id);
    }
    setSaving(false);
  };

  const handleSaveFinal = async (e) => {
    e.preventDefault();
    if (!isAdmin || !editingFinal) return;
    const s1 = finalScore1 === '' ? 0 : Number(finalScore1);
    const s2 = finalScore2 === '' ? 0 : Number(finalScore2);
    if (s1 === s2) {
      showToast('En 1v1 TDM no puede haber empate. Ingresa un ganador.', 'error');
      return;
    }
    await saveFinalScores(s1, s2);
  };

  if (loading) {
    return (
      <>
        <GoldWaveBackground />
        <div className="app-layer" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <p style={{ color: '#fbbf24' }}>Cargando RTG...</p>
        </div>
      </>
    );
  }

  if (!session) {
    return (
      <>
        <GoldWaveBackground />
        <div className="toast-container">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item ${t.type}`}>
              {t.msg}
            </div>
          ))}
        </div>
        <div className="app-layer" style={{ alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <OrbitEmblem />
            <h1 style={{ fontSize: '1.9rem', fontWeight: 800, letterSpacing: '0.28em', marginTop: 10 }}>RTG</h1>
            <p
              style={{
                fontSize: '0.72rem',
                letterSpacing: '0.18em',
                color: 'var(--muted)',
                textTransform: 'uppercase',
                marginBottom: 20,
              }}
            >
              Torneo 1v1 TDM • 3 Royal Pass
            </p>
            <form
              onSubmit={handleLogin}
              className="card card-gold"
              style={{ width: '100%', padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <div>
                <label
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: 'var(--muted)',
                    display: 'block',
                    marginBottom: 6,
                  }}
                >
                  USUARIO
                </label>
                <input
                  className="input"
                  placeholder="Ej. RTGJimmyRB"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div>
                <label
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: 'var(--muted)',
                    display: 'block',
                    marginBottom: 6,
                  }}
                >
                  CONTRASEÑA
                </label>
                <div className="password-wrap">
                  <input
                    className="input"
                    style={{ paddingRight: 40 }}
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label="Mostrar contraseña"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
              </div>

              {authError && <p style={{ color: 'var(--danger)', fontSize: '0.8rem' }}>{authError}</p>}

              <button className="btn btn-light" type="submit" style={{ marginTop: 4 }}>
                Ingresar
              </button>

              <p style={{ fontSize: '0.72rem', color: 'var(--muted)', textAlign: 'center', marginTop: 2 }}>
                Acceso privado • Solo integrantes del clan RTG
              </p>
            </form>
          </div>
        </div>
      </>
    );
  }

  const [semi1, semi2, third] = finalsBracket;
  const rpWinners = [
    { label: '1.er Royal Pass', name: semi1?.winnerId ? playerMap[semi1.winnerId] || '—' : 'Por definir' },
    { label: '2.do Royal Pass', name: semi2?.winnerId ? playerMap[semi2.winnerId] || '—' : 'Por definir' },
    { label: '3.er Royal Pass', name: third?.winnerId ? playerMap[third.winnerId] || '—' : 'Por definir' },
  ];

  return (
    <>
      <GoldWaveBackground />
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast-item ${t.type}`}>
            {t.msg}
          </div>
        ))}
      </div>

      <div className="app-layer" style={{ maxWidth: 1080, width: '100%', margin: '0 auto', padding: '18px 16px 48px' }}>
        <header style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
          <div className="session-pill">
            <span className={`session-dot ${isAdmin ? 'admin' : 'player'}`} />
            <span className="session-user">{profile?.username || 'Usuario'}</span>
            <span className={`session-role ${isAdmin ? 'admin' : 'player'}`}>
              {isAdmin ? 'ADMIN' : 'JUGADOR'}
            </span>
            <button
              className="session-logout"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              onClick={() => supabase.auth.signOut()}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </header>

        <section style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: 24 }}>
          <OrbitEmblem compact />
          <h1 style={{ fontSize: '2.1rem', fontWeight: 800, letterSpacing: '0.3em', marginTop: 8 }}>RTG</h1>
          <p
            style={{
              fontSize: '0.76rem',
              letterSpacing: '0.2em',
              color: 'var(--muted)',
              textTransform: 'uppercase',
              marginTop: 4,
            }}
          >
            Torneo 1v1 TDM • <span style={{ color: '#fbbf24', fontWeight: 700 }}>3 Royal Pass</span>
          </p>
          <button
            className="pill-btn"
            style={{ marginTop: 14 }}
            onClick={() => {
              setFeedback('');
              setShowPlayersModal(true);
            }}
          >
            <span className="avatars-stack">
              {players.slice(0, 4).map((p) => (
                <span key={p.id} className="avatar-chip">
                  {initials(p.tag)}
                </span>
              ))}
              {players.length > 4 && (
                <span
                  className="avatar-chip tnum"
                  style={{ background: 'rgba(245, 158, 11, 0.22)', color: '#fde68a' }}
                >
                  +{players.length - 4}
                </span>
              )}
            </span>
            <span>Ver Participantes ({players.length})</span>
            <span style={{ color: 'var(--muted)' }}>›</span>
          </button>
        </section>

        <main className="card" style={{ padding: 20, borderRadius: 24 }}>
          <nav className="tabs-bar">
            {[
              ['tabla', '📊 Tabla'],
              ['enfrentamientos', '⚔️ Enfrentamientos'],
              ['ruleta', '🎡 Ruleta'],
              ['finales', '🏆 Finales (Top 4)'],
              ['reglas', '📜 Reglas'],
            ].map(([id, label]) => (
              <button
                key={id}
                className={`tab-btn ${activeTab === id ? 'active' : ''}`}
                onClick={() => {
                  setFeedback('');
                  if (id !== 'ruleta' && spinAnimRef.current) {
                    cancelAnimationFrame(spinAnimRef.current);
                    spinAnimRef.current = null;
                    setIsSpinning(false);
                  }
                  setActiveTab(id);
                }}
              >
                {label}
              </button>
            ))}
          </nav>

          {feedback && !showPlayersModal && (
            <div className="banner-note">
              <span>{feedback}</span>
            </div>
          )}

          {/* TAB 1: TABLA DE POSICIONES */}
          {activeTab === 'tabla' && (
            <div className="fade-up">
              <div className="section-header">
                <div>
                  <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Tabla de Posiciones</h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    Sistema Suizo (4 rondas) • Ordenada por PTS, DIF y BF
                  </p>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <button type="button" className="copy-btn" onClick={handleCopyStandingsSummary}>
                    📋 Copiar tabla
                  </button>
                  <span className="status-badge ok">
                    <span className="status-dot ok" /> Top 4 clasifica a Finales
                  </span>
                </div>
              </div>

              <div className="table-wrap">
                <table className="rtg-table">
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'center', width: 48 }}>#</th>
                      <th>Jugador</th>
                      <th style={{ textAlign: 'center' }} title="Partidas Jugadas">PJ</th>
                      <th style={{ textAlign: 'center' }} title="Victorias">V</th>
                      <th style={{ textAlign: 'center' }} title="Derrotas">D</th>
                      <th style={{ textAlign: 'center' }} title="Bajas a Favor">BF</th>
                      <th style={{ textAlign: 'center' }} title="Bajas en Contra">BC</th>
                      <th style={{ textAlign: 'center' }} title="Diferencia de bajas">DIF</th>
                      <th style={{ textAlign: 'center', color: '#fbbf24' }} title="Puntos Totales">PTS</th>
                      <th style={{ textAlign: 'right' }}>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {standings.map((r, i) => {
                      const top4 = i < 4;
                      const isYou = isCurrentUser(r.tag);
                      const difColor = r.dif > 0 ? 'var(--ok)' : r.dif < 0 ? 'var(--danger)' : 'var(--muted)';
                      const rankDisplay = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1;
                      return (
                        <tr
                          key={r.id}
                          className={isYou ? 'row-you' : undefined}
                          style={!isYou && top4 ? { background: 'rgba(245, 158, 11, 0.03)' } : undefined}
                          onClick={() => setSelectedPlayer(r)}
                        >
                          <td className="tnum" style={{ textAlign: 'center' }}>
                            <span className={`rank-badge ${i === 3 ? 'top4' : ''}`} style={i < 3 ? { fontSize: '1rem' } : undefined}>
                              {rankDisplay}
                            </span>
                          </td>
                          <td>
                            <div className="player-cell">
                              <span className="player-avatar">{initials(r.tag)}</span>
                              <div>
                                <div style={{ fontWeight: 600 }}>
                                  {r.tag}
                                  {isYou && <span className="you-pill">Tú</span>}
                                </div>
                                {r.game_id && (
                                  <div className="tnum" style={{ fontSize: '0.68rem', color: '#71717a' }}>
                                    ID: {r.game_id}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="tnum" style={{ textAlign: 'center', color: '#d4d4d8' }}>{r.pj}</td>
                          <td className="tnum" style={{ textAlign: 'center', color: 'var(--ok)' }}>{r.v}</td>
                          <td className="tnum" style={{ textAlign: 'center', color: 'var(--muted)' }}>{r.d}</td>
                          <td className="tnum" style={{ textAlign: 'center', color: '#d4d4d8' }}>{r.bf}</td>
                          <td className="tnum" style={{ textAlign: 'center', color: 'var(--muted)' }}>{r.bc}</td>
                          <td className="tnum" style={{ textAlign: 'center', fontWeight: 600, color: difColor }}>
                            {r.dif > 0 ? `+${r.dif}` : r.dif}
                          </td>
                          <td className="tnum" style={{ textAlign: 'center', fontWeight: 800, color: '#fbbf24' }}>
                            {r.pts}
                          </td>
                          <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {top4 ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#34d399', fontSize: '0.78rem', fontWeight: 600 }}>
                                <span className="status-dot ok" /> Clasifica
                              </span>
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)', fontSize: '0.78rem' }}>
                                <span className="status-dot muted" /> En juego
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p style={{ fontSize: '0.72rem', color: '#71717a', marginTop: 12 }}>
                Haz clic en cualquier jugador para ver sus estadísticas e historial de partidas.
              </p>

              <div className="glossary-box">
                <div className="glossary-title">
                  <span>📖</span> Glosario de la tabla
                </div>
                <div className="glossary-grid" style={{ marginTop: 0 }}>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>PJ:</strong> Partidas Jugadas
                  </div>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>V:</strong> Victorias (+3 puntos cada una)
                  </div>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>D:</strong> Derrotas (0 puntos)
                  </div>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>BF:</strong> Bajas a Favor (kills conseguidas)
                  </div>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>BC:</strong> Bajas en Contra (kills recibidas)
                  </div>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>DIF:</strong> Diferencia de bajas (BF menos BC, criterio de desempate)
                  </div>
                  <div className="glossary-item">
                    <strong style={{ color: '#fcd34d' }}>PTS:</strong> Puntos totales
                  </div>
                  <div className="glossary-item highlight">
                    <strong style={{ color: '#fbbf24' }}>BYE:</strong> Pase automático con victoria (+3 pts) cuando hay número impar de jugadores
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ENFRENTAMIENTOS */}
          {activeTab === 'enfrentamientos' && (
            <div className="fade-up">
              <div className="rounds-toolbar">
                <div>
                  <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Enfrentamientos por Ronda</h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                    {isAdmin
                      ? 'Como Admin, haz clic en un duelo para registrar o editar las bajas (o victoria por default).'
                      : 'Vista de solo lectura. Los resultados se actualizan en tiempo real.'}
                  </p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  <div className="round-pills">
                    {[1, 2, 3, 4].map((r) => {
                      const prog = roundProgressMap[r];
                      return (
                        <button
                          key={r}
                          className={`round-pill tnum ${activeRound === r ? 'active' : ''}`}
                          onClick={() => setActiveRound(r)}
                        >
                          Ronda {r}
                          {prog?.total > 0 && (
                            <span className="round-progress">
                              ({prog.done}/{prog.total})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {roundMatches.length > 0 && (
                    <button type="button" className="copy-btn" onClick={handleCopyRoundSummary}>
                      📋 Copiar R{activeRound}
                    </button>
                  )}
                  {isAdmin && roundMatches.length > 0 && (
                    <button
                      type="button"
                      className="copy-btn"
                      style={{ color: 'var(--danger)', borderColor: 'rgba(248, 113, 113, 0.35)' }}
                      disabled={saving}
                      onClick={handleResetActiveRound}
                    >
                      Reiniciar R{activeRound}
                    </button>
                  )}
                </div>
              </div>

              {isAdmin && roundMatches.length === 0 && (
                <div className="banner-note">
                  <span>
                    {activeRound === 1
                      ? 'Puedes sortear la Ronda 1 en la pestaña Ruleta o generarla aquí automáticamente.'
                      : `Genera automáticamente los cruces suizos de la Ronda ${activeRound} según la tabla actual.`}
                  </span>
                  <button
                    className="btn btn-light"
                    style={{ padding: '8px 14px', fontSize: '0.78rem' }}
                    disabled={saving}
                    onClick={handleGenerateSwissRound}
                  >
                    {saving ? 'Generando...' : `Generar Ronda ${activeRound} (Suizo)`}
                  </button>
                </div>
              )}

              {roundMatches.length === 0 ? (
                <div
                  className="match-box"
                  style={{ textAlign: 'center', color: 'var(--muted)', borderStyle: 'dashed', padding: '36px 16px' }}
                >
                  <p style={{ fontWeight: 600 }}>No hay enfrentamientos registrados para la Ronda {activeRound}.</p>
                  <p style={{ fontSize: '0.78rem', marginTop: 6 }}>
                    {activeRound === 1
                      ? 'Ve a la pestaña Ruleta para sortear los duelos.'
                      : 'El Admin puede generar los cruces suizos aquí arriba.'}
                  </p>
                </div>
              ) : (
                <div className="matches-grid">
                  {roundMatches.map((m, idx) => {
                    const isBye = Boolean(m.is_bye || !m.player2_id);
                    const p1Name = playerMap[m.player1_id] || 'Jugador 1';
                    const p2Name = isBye ? 'BYE (+3 pts)' : playerMap[m.player2_id] || 'Jugador 2';
                    const p1Obj = playerObjMap[m.player1_id];
                    const p2Obj = playerObjMap[m.player2_id];
                    const done = Boolean(m.played);
                    const k1 = Number(m.kills1 ?? 0);
                    const k2 = Number(m.kills2 ?? 0);
                    const p1Win = done && !isBye && k1 > k2;
                    const p2Win = done && !isBye && k2 > k1;
                    const involvesYou = isCurrentUser(p1Name) || (!isBye && isCurrentUser(p2Name));
                    const isDefaultWin = done && !isBye && ((k1 === 40 && k2 === 0) || (k1 === 0 && k2 === 40));

                    return (
                      <div
                        key={m.id}
                        className={`match-box ${isAdmin && !isBye ? 'clickable' : ''} ${involvesYou ? 'is-you' : ''}`}
                        style={
                          isBye
                            ? {
                                borderColor: 'rgba(245, 158, 11, 0.35)',
                                background: 'rgba(245, 158, 11, 0.06)',
                              }
                            : undefined
                        }
                        onClick={() => openEditMatch(m)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                          <span>
                            {isBye ? 'Pase Automático (BYE)' : `Ronda ${m.round} • Duelo ${idx + 1}`}
                            {involvesYou && <span className="you-pill">Tú</span>}
                          </span>
                          <span style={{ color: isBye || !done ? '#fbbf24' : 'var(--ok)', fontWeight: 700 }}>
                            {isBye ? '+3 pts' : done ? (isDefaultWin ? 'Default' : 'Finalizado') : isAdmin ? 'Registrar ›' : 'Pendiente'}
                          </span>
                        </div>

                        {isBye ? (
                          <div style={{ marginTop: 10, fontWeight: 700, color: '#fde68a', fontSize: '0.94rem' }}>
                            {p1Name}
                          </div>
                        ) : (
                          <>
                            <div className="match-vs-row">
                              <span style={{ fontWeight: 600, flex: 1, minWidth: 0, color: p1Win ? '#fcd34d' : 'var(--text)' }}>
                                {p1Name}
                              </span>
                              <span
                                className="score-chip tnum"
                                style={p1Win ? { borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fbbf24' } : undefined}
                              >
                                {done ? k1 : '—'}
                              </span>
                              <span style={{ fontSize: '0.68rem', color: 'var(--muted)', fontWeight: 700 }}>VS</span>
                              <span
                                className="score-chip tnum"
                                style={p2Win ? { borderColor: 'rgba(245, 158, 11, 0.45)', color: '#fbbf24' } : undefined}
                              >
                                {done ? k2 : '—'}
                              </span>
                              <span style={{ fontWeight: 600, flex: 1, minWidth: 0, textAlign: 'right', color: p2Win ? '#fcd34d' : 'var(--text)' }}>
                                {p2Name}
                              </span>
                            </div>

                            {(p1Obj?.game_id || p2Obj?.game_id) && (
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                  marginTop: 10,
                                  paddingTop: 8,
                                  borderTop: '1px solid rgba(255,255,255,0.06)',
                                }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div>
                                  {p1Obj?.game_id && (
                                    <button
                                      type="button"
                                      className="copy-btn copy-btn-xs tnum"
                                      onClick={() => copyToClipboard(p1Obj.game_id, `ID de ${p1Name} copiado`)}
                                    >
                                      📋 {p1Obj.game_id}
                                    </button>
                                  )}
                                </div>
                                <div>
                                  {p2Obj?.game_id && (
                                    <button
                                      type="button"
                                      className="copy-btn copy-btn-xs tnum"
                                      onClick={() => copyToClipboard(p2Obj.game_id, `ID de ${p2Name} copiado`)}
                                    >
                                      📋 {p2Obj.game_id}
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: RULETA INTERACTIVA */}
          {activeTab === 'ruleta' && (
            <div className="fade-up roulette-layout">
              <div className="roulette-wheel-col">
                <div className="section-header" style={{ width: '100%' }}>
                  <div>
                    <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Ruleta Oficial — Ronda 1</h2>
                    <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      Sortea parejas al azar • El último impar recibe BYE (+3 pts)
                    </p>
                  </div>
                  <span className="status-badge gold tnum">{rouletteRemaining.length} pendientes</span>
                </div>

                <div className="roulette-wheel-wrap">
                  <div className={`roulette-pointer ${pointerPulse ? 'pulse' : ''}`} />
                  <canvas ref={rouletteCanvasRef} className="roulette-canvas" />
                </div>

                {isAdmin ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-light"
                      style={{ width: '100%', maxWidth: 280, marginTop: 14, padding: '12px 18px' }}
                      disabled={isSpinning || saving || rouletteRemaining.length === 0}
                      onClick={handleSpinRoulette}
                    >
                      {rouletteRemaining.length === 0
                        ? 'Sorteo Completado'
                        : isSpinning
                        ? 'Girando...'
                        : 'Girar Ruleta'}
                    </button>

                    <div className="roulette-admin-actions">
                      <button
                        type="button"
                        className="btn"
                        style={{
                          fontSize: '0.78rem',
                          padding: '8px 14px',
                          background: 'rgba(245, 158, 11, 0.14)',
                          border: '1px solid rgba(245, 158, 11, 0.35)',
                          color: '#fcd34d',
                        }}
                        disabled={isSpinning || saving || players.length < 2}
                        onClick={handleAutoPairRound1}
                      >
                        Sortear Todo Automático
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ fontSize: '0.78rem', padding: '8px 14px', color: 'var(--danger)' }}
                        disabled={isSpinning || saving || (round1Matches.length === 0 && !roulettePendingFirstId)}
                        onClick={handleResetRoulette}
                      >
                        Reiniciar Ruleta
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="roulette-readonly-note">
                    Solo los <strong style={{ color: '#fcd34d' }}>Admin</strong> pueden girar la ruleta y reiniciar el sorteo.
                  </p>
                )}
              </div>

              <div className="roulette-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--muted)' }}>
                    Último seleccionado
                  </span>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fcd34d' }}>{rouletteLastPicked}</span>
                </div>

                <h3
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    color: 'var(--muted)',
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-subtle)',
                    marginBottom: 10,
                  }}
                >
                  Cruces formados (Ronda 1)
                </h3>

                <div className="roulette-pairs-list">
                  {roulettePendingFirstId && (
                    <div className="roulette-pair-item pending">
                      <span style={{ fontWeight: 700, color: '#fcd34d' }}>
                        {playerMap[roulettePendingFirstId] || 'Jugador'}
                      </span>
                      <span style={{ color: 'var(--muted)', fontSize: '0.74rem' }}>Esperando rival...</span>
                    </div>
                  )}

                  {round1Matches.length === 0 && !roulettePendingFirstId ? (
                    <p style={{ fontSize: '0.8rem', color: '#71717a', textAlign: 'center', padding: '18px 8px' }}>
                      Aún no se han formado cruces en la Ronda 1.
                    </p>
                  ) : (
                    round1Matches.map((m, i) =>
                      m.is_bye || !m.player2_id ? (
                        <div key={m.id} className="roulette-pair-item bye">
                          <span style={{ fontWeight: 700, color: '#fcd34d' }}>
                            {playerMap[m.player1_id] || 'Jugador'}
                          </span>
                          <span style={{ color: '#fbbf24', fontWeight: 700, fontSize: '0.74rem' }}>BYE (+3 pts)</span>
                        </div>
                      ) : (
                        <div key={m.id} className="roulette-pair-item">
                          <span className="tnum" style={{ color: '#71717a' }}>#{i + 1}</span>
                          <span style={{ fontWeight: 600, flex: 1 }}>
                            {playerMap[m.player1_id] || 'Jugador 1'}{' '}
                            <span style={{ color: '#fbbf24', margin: '0 4px' }}>vs</span>{' '}
                            {playerMap[m.player2_id] || 'Jugador 2'}
                          </span>
                        </div>
                      )
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: FINALES (TOP 4 BRACKET) */}
          {activeTab === 'finales' && (
            <div className="fade-up">
              <div style={{ marginBottom: 18 }}>
                <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Fase Final — Top 4 (3 Royal Pass)</h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Los ganadores de Semifinal aseguran su RP al instante. Los perdedores juegan por el 3.er RP.
                </p>
              </div>

              <div className="finals-grid">
                {finalsBracket.map((slot) => {
                  const played = slot.winnerId !== null;
                  const p1Name = slot.p1Id ? playerMap[slot.p1Id] || 'Jugador' : 'Por definir';
                  const p2Name = slot.p2Id ? playerMap[slot.p2Id] || 'Jugador' : 'Por definir';
                  const p1Win = played && slot.winnerId === slot.p1Id;
                  const p2Win = played && slot.winnerId === slot.p2Id;
                  const editable = isAdmin && Boolean(slot.p1Id && slot.p2Id);

                  return (
                    <div
                      key={slot.key}
                      className={`finals-card ${editable ? 'clickable' : ''} ${slot.key === 'third' ? 'span-2' : ''}`}
                      onClick={() => openEditFinal(slot)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
                        <div>
                          <h3 style={{ fontSize: '0.94rem', fontWeight: 700 }}>{slot.title}</h3>
                          <p style={{ fontSize: '0.74rem', color: '#fbbf24', marginTop: 2 }}>{slot.subtitle}</p>
                        </div>
                        <span
                          style={{
                            fontSize: '0.66rem',
                            fontWeight: 700,
                            letterSpacing: '0.08em',
                            textTransform: 'uppercase',
                            padding: '3px 9px',
                            borderRadius: 999,
                            background: played ? 'rgba(52, 211, 153, 0.14)' : 'rgba(255, 255, 255, 0.06)',
                            color: played ? 'var(--ok)' : 'var(--muted)',
                          }}
                        >
                          {played ? 'Finalizado' : editable ? 'Editar ›' : 'Pendiente'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div className={`finals-slot ${p1Win ? 'winner' : ''} ${isCurrentUser(p1Name) ? 'is-you' : ''}`}>
                          <span style={{ fontWeight: 600 }}>
                            {p1Name}
                            {isCurrentUser(p1Name) && <span className="you-pill">Tú</span>}
                          </span>
                          <span className="tnum" style={{ fontWeight: 700, color: p1Win ? '#fbbf24' : 'var(--muted)' }}>
                            {played ? slot.s1 : '—'}
                          </span>
                        </div>
                        <div className={`finals-slot ${p2Win ? 'winner' : ''} ${isCurrentUser(p2Name) ? 'is-you' : ''}`}>
                          <span style={{ fontWeight: 600 }}>
                            {p2Name}
                            {isCurrentUser(p2Name) && <span className="you-pill">Tú</span>}
                          </span>
                          <span className="tnum" style={{ fontWeight: 700, color: p2Win ? '#fbbf24' : 'var(--muted)' }}>
                            {played ? slot.s2 : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rp-winners-box">
                <h3
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: '#fbbf24',
                    marginBottom: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span>👑</span> Ganadores de Royal Pass (RP)
                </h3>
                <div className="rp-winners-grid">
                  {rpWinners.map((w) => (
                    <div key={w.label} className="rp-winner-card">
                      <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.12em', color: '#fbbf24', fontWeight: 600 }}>
                        {w.label}
                      </div>
                      <div style={{ fontSize: '0.94rem', fontWeight: 700, marginTop: 6 }}>{w.name}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: REGLAS OFICIALES */}
          {activeTab === 'reglas' && (
            <div className="fade-up">
              <div style={{ marginBottom: 16 }}>
                <h2 style={{ fontSize: '1.08rem', fontWeight: 700 }}>Reglamento Oficial — RTG 1v1 TDM</h2>
                <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Premio total: <span style={{ color: '#fbbf24', fontWeight: 700 }}>3 Royal Pass (RP)</span>
                </p>
              </div>

              <div className="rules-grid">
                <div className="rule-card highlight">
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                    <div className="rule-icon-box">🛡️</div>
                    <div>
                      <h3 style={{ fontSize: '0.92rem', fontWeight: 700, color: '#fcd34d' }}>
                        Requisito Obligatorio — Clan RTG
                      </h3>
                      <p style={{ fontSize: '0.8rem', color: '#d4d4d8', marginTop: 5, lineHeight: 1.55 }}>
                        Para participar debes pertenecer al clan <strong style={{ color: '#fff' }}>RTG (Riatudos Gaming)</strong> y llevar obligatoriamente el tag <strong style={{ color: '#fbbf24' }}>RTG</strong> en tu nombre dentro del juego.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rule-card">
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 10 }}>🎡 1. Sorteo de Rivales</h3>
                  <ul className="rule-list">
                    <li>Los enfrentamientos de la Ronda 1 se sortean usando la ruleta oficial.</li>
                    <li>
                      Si somos número impar, al último que quede en la ruleta le toca pase automático (
                      <strong style={{ color: '#fcd34d' }}>Bye</strong>) con victoria (+3 pts).
                    </li>
                  </ul>
                </div>

                <div className="rule-card">
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 10 }}>📊 2. Formato de Rondas y Puntos</h3>
                  <ul className="rule-list">
                    <li>
                      Todos juegan las <strong style={{ color: '#fff' }}>4 rondas completas</strong> (sistema suizo).
                    </li>
                    <li>
                      Victoria: <strong style={{ color: 'var(--ok)' }}>3 pts</strong> • Derrota:{' '}
                      <strong style={{ color: 'var(--muted)' }}>0 pts</strong>.
                    </li>
                    <li>Desempate: Diferencia de kills (BF − BC). Obligatorio mandar captura del resultado final.</li>
                  </ul>
                </div>

                <div className="rule-card">
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 10 }}>🥇 3. ¿Cómo se ganan los 3 RP?</h3>
                  <ul className="rule-list">
                    <li>
                      Clasifican los <strong style={{ color: '#fcd34d' }}>4 mejores</strong> de la tabla general.
                    </li>
                    <li>
                      <strong style={{ color: '#fff' }}>Semifinales:</strong> 1.º vs 4.º y 2.º vs 3.º. Los 2 ganadores aseguran su RP al instante.
                    </li>
                    <li>
                      <strong style={{ color: '#fff' }}>Duelo por el 3.er RP:</strong> Los 2 perdedores de semifinal juegan un 1v1 por el tercer RP.
                    </li>
                  </ul>
                </div>

                <div className="rule-card">
                  <h3 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: 10 }}>
                    🔫 4. Reglas de la Sala (Almacén / Warehouse)
                  </h3>
                  <ul className="rule-list">
                    <li>
                      Modo: 1v1 a <strong style={{ color: '#fff' }}>40 bajas</strong> (o quien tenga más al acabar los 10 minutos).
                    </li>
                    <li>
                      Arma permitida: <strong style={{ color: '#fcd34d' }}>Solo M416</strong>. Prohibido snipers, escopetas, pistolas, granadas o sartén.
                    </li>
                    <li>
                      Prohibido subirse a cajas altas/glitches y usar deslizamiento (
                      <strong style={{ color: 'var(--danger)' }}>slide</strong>).
                    </li>
                    <li>
                      Tolerancia: Máximo <strong style={{ color: '#fff' }}>5 minutos</strong> para entrar tras pasar el ID; si no entra, pierde por default (40–0).
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL: EDITAR RESULTADO DE PARTIDA */}
      {editingMatch && (
        <div className="modal-backdrop" onClick={() => setEditingMatch(null)}>
          <div className="card card-gold modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>Registrar Resultado • R{editingMatch.round}</strong>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2 }}>
                  {playerMap[editingMatch.player1_id]} vs {playerMap[editingMatch.player2_id]}
                </div>
              </div>
              <button className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => setEditingMatch(null)}>✕</button>
            </div>
            <form onSubmit={handleSaveMatch} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                    {playerMap[editingMatch.player1_id]}
                  </label>
                  <input
                    className="input tnum"
                    type="text"
                    inputMode="numeric"
                    placeholder="0–40"
                    value={editScore1}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setEditScore1(sanitizeScoreInput(e.target.value))}
                    required
                  />
                  {playerObjMap[editingMatch.player1_id]?.game_id && (
                    <button
                      type="button"
                      className="copy-btn copy-btn-xs tnum"
                      style={{ marginTop: 6 }}
                      onClick={() =>
                        copyToClipboard(
                          playerObjMap[editingMatch.player1_id].game_id,
                          `ID de ${playerMap[editingMatch.player1_id]} copiado`
                        )
                      }
                    >
                      📋 {playerObjMap[editingMatch.player1_id].game_id}
                    </button>
                  )}
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                    {playerMap[editingMatch.player2_id]}
                  </label>
                  <input
                    className="input tnum"
                    type="text"
                    inputMode="numeric"
                    placeholder="0–40"
                    value={editScore2}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setEditScore2(sanitizeScoreInput(e.target.value))}
                    required
                  />
                  {playerObjMap[editingMatch.player2_id]?.game_id && (
                    <button
                      type="button"
                      className="copy-btn copy-btn-xs tnum"
                      style={{ marginTop: 6 }}
                      onClick={() =>
                        copyToClipboard(
                          playerObjMap[editingMatch.player2_id].game_id,
                          `ID de ${playerMap[editingMatch.player2_id]} copiado`
                        )
                      }
                    >
                      📋 {playerObjMap[editingMatch.player2_id].game_id}
                    </button>
                  )}
                </div>
              </div>
              <p style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                Victoria = 3 pts • Derrota = 0 pts. La tabla de posiciones se recalcula al instante.
              </p>
              <button className="btn btn-light" type="submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar Resultado'}
              </button>

              <div className="default-win-box">
                <div className="default-win-title">Victoria por Default (Incomparecencia)</div>
                <div className="default-win-grid">
                  <button
                    type="button"
                    className="btn-default-win"
                    disabled={saving}
                    onClick={() =>
                      saveMatchScores(
                        40,
                        0,
                        `Victoria por default para ${playerMap[editingMatch.player1_id]} (40–0)`
                      )
                    }
                  >
                    Gana {playerMap[editingMatch.player1_id]}
                    <div className="tnum" style={{ opacity: 0.8 }}>40 – 0</div>
                  </button>
                  <button
                    type="button"
                    className="btn-default-win"
                    disabled={saving}
                    onClick={() =>
                      saveMatchScores(
                        0,
                        40,
                        `Victoria por default para ${playerMap[editingMatch.player2_id]} (0–40)`
                      )
                    }
                  >
                    Gana {playerMap[editingMatch.player2_id]}
                    <div className="tnum" style={{ opacity: 0.8 }}>0 – 40</div>
                  </button>
                </div>
              </div>
            </form>
            <div className="modal-footer">
              <span>RTG • Riatudos Gaming</span>
              <span>ESC para cerrar</span>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR RESULTADO FINAL */}
      {editingFinal && (
        <div className="modal-backdrop" onClick={() => setEditingFinal(null)}>
          <div className="card card-gold modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>{editingFinal.title}</strong>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2 }}>
                  {playerMap[editingFinal.p1Id]} vs {playerMap[editingFinal.p2Id]}
                </div>
              </div>
              <button className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => setEditingFinal(null)}>✕</button>
            </div>
            <form onSubmit={handleSaveFinal} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                    {playerMap[editingFinal.p1Id]}
                  </label>
                  <input
                    className="input tnum"
                    type="text"
                    inputMode="numeric"
                    placeholder="0–40"
                    value={finalScore1}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setFinalScore1(sanitizeScoreInput(e.target.value))}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.78rem', color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                    {playerMap[editingFinal.p2Id]}
                  </label>
                  <input
                    className="input tnum"
                    type="text"
                    inputMode="numeric"
                    placeholder="0–40"
                    value={finalScore2}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setFinalScore2(sanitizeScoreInput(e.target.value))}
                    required
                  />
                </div>
              </div>
              <button className="btn btn-light" type="submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Guardar Resultado Final'}
              </button>

              <div className="default-win-box">
                <div className="default-win-title">Victoria por Default (Incomparecencia)</div>
                <div className="default-win-grid">
                  <button
                    type="button"
                    className="btn-default-win"
                    disabled={saving}
                    onClick={() =>
                      saveFinalScores(
                        40,
                        0,
                        `Victoria por default para ${playerMap[editingFinal.p1Id]} (40–0)`
                      )
                    }
                  >
                    Gana {playerMap[editingFinal.p1Id]}
                    <div className="tnum" style={{ opacity: 0.8 }}>40 – 0</div>
                  </button>
                  <button
                    type="button"
                    className="btn-default-win"
                    disabled={saving}
                    onClick={() =>
                      saveFinalScores(
                        0,
                        40,
                        `Victoria por default para ${playerMap[editingFinal.p2Id]} (0–40)`
                      )
                    }
                  >
                    Gana {playerMap[editingFinal.p2Id]}
                    <div className="tnum" style={{ opacity: 0.8 }}>0 – 40</div>
                  </button>
                </div>
              </div>
            </form>
            <div className="modal-footer">
              <span>RTG • Riatudos Gaming</span>
              <span>ESC para cerrar</span>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMACIÓN */}
      {confirmDialog && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 70 }}
          onClick={() => {
            setConfirmDialog(null);
            setConfirmInput('');
          }}
        >
          <div className="card card-gold modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '18px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{confirmDialog.title}</strong>
              <button
                className="btn btn-ghost"
                style={{ padding: '4px 10px' }}
                onClick={() => {
                  setConfirmDialog(null);
                  setConfirmInput('');
                }}
              >
                ✕
              </button>
            </div>
            <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ fontSize: '0.86rem', color: '#d4d4d8', lineHeight: 1.55 }}>{confirmDialog.message}</p>
              {confirmDialog.requireText && (
                <div>
                  <label style={{ fontSize: '0.74rem', color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
                    Escribe <strong style={{ color: '#fca5a5' }}>{confirmDialog.requireText}</strong> para confirmar:
                  </label>
                  <input
                    className="input"
                    placeholder={confirmDialog.requireText}
                    value={confirmInput}
                    onChange={(e) => setConfirmInput(e.target.value)}
                    autoFocus
                  />
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setConfirmDialog(null);
                    setConfirmInput('');
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className={`btn ${confirmDialog.danger ? 'btn-danger' : 'btn-light'}`}
                  disabled={
                    saving ||
                    (Boolean(confirmDialog.requireText) &&
                      confirmInput.trim().toUpperCase() !== confirmDialog.requireText.toUpperCase())
                  }
                  onClick={async () => {
                    const fn = confirmDialog.onConfirm;
                    setConfirmDialog(null);
                    setConfirmInput('');
                    if (fn) await fn();
                  }}
                >
                  {confirmDialog.confirmLabel || 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PARTICIPANTES */}
      {showPlayersModal && (
        <div className="modal-backdrop" onClick={() => { setShowPlayersModal(false); setEditingPlayerId(null); }}>
          <div className="card card-gold modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>Participantes del Torneo</strong>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2 }}>
                  Actualmente hay {players.length} jugadores inscritos del clan RTG
                </div>
              </div>
              <button className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => { setShowPlayersModal(false); setEditingPlayerId(null); }}>✕</button>
            </div>
            <div style={{ padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {isAdmin && (
                <form onSubmit={handleAddPlayer} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="Tag (ej. RTGNuevo)"
                      value={newPlayerTag}
                      onChange={(e) => setNewPlayerTag(e.target.value)}
                      required
                    />
                    <input
                      className="input tnum"
                      style={{ maxWidth: 150 }}
                      placeholder="ID juego (opc.)"
                      value={newPlayerGameId}
                      onChange={(e) => setNewPlayerGameId(e.target.value)}
                    />
                  </div>
                  <button className="btn btn-light" style={{ width: '100%' }} type="submit">+ Agregar Jugador</button>
                </form>
              )}
              {feedback && <p style={{ fontSize: '0.8rem', color: '#fcd34d' }}>{feedback}</p>}
              {players.map((p) => {
                const isEditing = editingPlayerId === p.id;
                return (
                  <div key={p.id} className="player-row-card">
                    <div className="player-row-top">
                      <div className="player-cell">
                        <span className="player-avatar">{initials(p.tag)}</span>
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {p.tag}
                            {isCurrentUser(p.tag) && <span className="you-pill">Tú</span>}
                          </div>
                          {!isEditing && (
                            <div className="game-id-row">
                              <span className="game-id-text tnum">
                                {p.game_id ? `ID: ${p.game_id}` : 'Sin ID de juego'}
                              </span>
                              {p.game_id && (
                                <button
                                  type="button"
                                  className="copy-btn copy-btn-xs"
                                  onClick={() => copyToClipboard(p.game_id, `ID de ${p.tag} copiado`)}
                                >
                                  Copiar
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {isAdmin && !isEditing && (
                          <button
                            type="button"
                            className="copy-btn copy-btn-xs"
                            title="Editar ID del juego"
                            onClick={() => {
                              setEditingPlayerId(p.id);
                              setEditingGameIdVal(p.game_id || '');
                            }}
                          >
                            ✏️ ID
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            className="btn btn-ghost"
                            style={{ padding: '4px 10px', color: 'var(--danger)' }}
                            title="Eliminar jugador"
                            onClick={() => handleDeletePlayer(p)}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    {isAdmin && isEditing && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          className="input tnum"
                          style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                          placeholder="Ej. 5120418901"
                          value={editingGameIdVal}
                          onChange={(e) => setEditingGameIdVal(e.target.value)}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="btn btn-light"
                          style={{ padding: '6px 12px', fontSize: '0.76rem' }}
                          onClick={() => handleSaveGameId(p)}
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ padding: '6px 10px', fontSize: '0.76rem' }}
                          onClick={() => setEditingPlayerId(null)}
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
              {isAdmin && (
                <div style={{ marginTop: 8, paddingTop: 14, borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ fontSize: '0.78rem', padding: '8px 14px', color: 'var(--danger)', borderColor: 'rgba(248, 113, 113, 0.35)' }}
                    disabled={saving}
                    onClick={handleResetTournament}
                  >
                    Reiniciar Torneo Completo
                  </button>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <span>RTG • Riatudos Gaming</span>
              <span>ESC para cerrar</span>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DETALLE E HISTORIAL DEL JUGADOR */}
      {selectedPlayer && (
        <div className="modal-backdrop" onClick={() => setSelectedPlayer(null)}>
          <div className="card card-gold modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong>{selectedPlayer.tag}</strong>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="tnum">{selectedPlayer.game_id ? `ID: ${selectedPlayer.game_id}` : 'Clan RTG • Estadísticas'}</span>
                  {selectedPlayer.game_id && (
                    <button
                      type="button"
                      className="copy-btn copy-btn-xs"
                      onClick={() => copyToClipboard(selectedPlayer.game_id, `ID de ${selectedPlayer.tag} copiado`)}
                    >
                      📋 Copiar ID
                    </button>
                  )}
                </div>
              </div>
              <button className="btn btn-ghost" style={{ padding: '4px 10px' }} onClick={() => setSelectedPlayer(null)}>✕</button>
            </div>
            <div style={{ padding: 20, overflowY: 'auto' }}>
              <div className="player-stats-grid tnum">
                <div className="player-stat-box">
                  <div className="player-stat-label">PTS</div>
                  <div className="player-stat-val" style={{ color: '#fbbf24' }}>{selectedPlayer.pts}</div>
                </div>
                <div className="player-stat-box">
                  <div className="player-stat-label">V / D</div>
                  <div className="player-stat-val">{selectedPlayer.v} - {selectedPlayer.d}</div>
                </div>
                <div className="player-stat-box">
                  <div className="player-stat-label">BF / BC</div>
                  <div className="player-stat-val">{selectedPlayer.bf} / {selectedPlayer.bc}</div>
                </div>
                <div className="player-stat-box">
                  <div className="player-stat-label">DIF</div>
                  <div className="player-stat-val" style={{ color: selectedPlayer.dif >= 0 ? 'var(--ok)' : 'var(--danger)' }}>
                    {selectedPlayer.dif > 0 ? `+${selectedPlayer.dif}` : selectedPlayer.dif}
                  </div>
                </div>
              </div>

              <h4 style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--muted)', marginBottom: 10 }}>
                Historial de Partidas
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {selectedPlayer.history.length === 0 ? (
                  <p style={{ color: 'var(--muted)', fontSize: '0.84rem', textAlign: 'center', padding: '18px 0' }}>
                    Aún no hay partidas registradas para este jugador.
                  </p>
                ) : (
                  selectedPlayer.history.map((h, i) => (
                    <div key={i} className="history-row">
                      <div>
                        <span style={{ color: '#71717a', marginRight: 8 }}>R{h.round}</span>
                        <span style={{ fontWeight: 600 }}>vs {h.vs}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} className="tnum">
                        <span style={{ color: '#d4d4d8' }}>{h.score}</span>
                        <span className={`result-pill ${h.res === 'V' ? 'win' : 'loss'}`}>
                          {h.res === 'V' ? 'Victoria' : 'Derrota'}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="modal-footer">
              <span>RTG • Riatudos Gaming</span>
              <span>ESC para cerrar</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
