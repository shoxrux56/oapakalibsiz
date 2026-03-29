// ============================================================
// APOKALIPSIS - App.js  [YANGILANGAN v2.0]
// Haqiqiy o'yinchilar lobby + Ko'p tilli + Vahima + Joker tanlovi
// + Anonimlik (rolsiz arena) + 3D G'alaba animatsiyasi
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useAnimation } from 'framer-motion';

import GameEngine, { PHASES, TEAMS, ROLES } from './GameEngine.js';
import ApocalypseEvents, { DIAMOND_PACKS } from './ApocalypseEvents.js';
import audioManager from './AudioManager.js';
import { getLocale, LANG_LABELS, SUPPORTED_LANGS } from './locales.js';

import {
  ApocButton,
  PlayerCard,
  ChatLog,
  RoleRevealCard,
  BlackMarketModal,
  GameOverScreen3D,     // ← Yangi 3D ekran (quyida ko'ring)
} from './GameComponents.js';

// ===================== TELEGRAM WEBAPP HELPER =====================
const tg = window?.Telegram?.WebApp;
const tgUser = tg?.initDataUnsafe?.user || null;

// ===================== VAHIMA EFFEKTI =====================
// [YANGI] Qizil miltillash + Vibration API
function PanicOverlay({ active }) {
  useEffect(() => {
    if (active && navigator.vibrate) {
      navigator.vibrate([200, 100, 200, 100, 400]);
    }
  }, [active]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className="fixed inset-0 z-50 pointer-events-none"
          style={{ background: 'rgba(220,0,0,0.25)' }}
          animate={{ opacity: [0, 1, 0, 1, 0, 0.8, 0] }}
          transition={{ duration: 1.4, times: [0, 0.1, 0.25, 0.35, 0.5, 0.7, 1] }}
        />
      )}
    </AnimatePresence>
  );
}

// ===================== METEOR ZARRACHALARI =====================
function MeteorParticles({ active }) {
  const particles = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 4 + 1,
    delay: Math.random() * 0.3,
    duration: 0.3 + Math.random() * 0.4,
  }));

  return (
    <AnimatePresence>
      {active && (
        <motion.div className="fixed inset-0 z-50 pointer-events-none overflow-hidden">
          {particles.map(p => (
            <motion.div
              key={p.id}
              className="absolute rounded-full bg-red-500"
              style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.size, height: p.size }}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: [0, 1, 0], scale: [0, 2, 0], y: [0, -50] }}
              transition={{ delay: p.delay, duration: p.duration }}
            />
          ))}
          <motion.div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(circle, #ef444440 0%, transparent 70%)' }}
            animate={{ opacity: [0, 0.8, 0, 0.6, 0] }}
            transition={{ duration: 0.6 }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ===================== TIL TANLASH EKRANI =====================
// [YANGI] O'yin boshida ko'rsatiladi
function LangSelect({ onSelect }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <div className="text-4xl mb-6">☢️</div>
        <h1 className="text-3xl font-black text-red-500 mb-2 tracking-widest">APOKALIPSIS</h1>
        <p className="text-gray-500 text-sm mb-8 uppercase tracking-widest">Tilni tanlang / Choose language</p>
        <div className="grid grid-cols-3 gap-3 max-w-xs mx-auto">
          {SUPPORTED_LANGS.map(lang => (
            <motion.button
              key={lang}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onSelect(lang)}
              className="bg-gray-900 border border-red-900 text-gray-300 rounded px-3 py-2 text-sm font-bold hover:border-red-500 hover:text-white transition-all"
            >
              {LANG_LABELS[lang]}
            </motion.button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

// ===================== LOBBY EKRANI =====================
// [YANGI] Haqiqiy o'yinchilar kutish zali
function LobbyScreen({ players, isHost, localPlayer, t, onJoin, onStart, onLeave }) {
  const minPlayers = 4;

  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">⚡</div>
          <h1 className="text-2xl font-black text-red-500 tracking-widest mb-1">APOKALIPSIS</h1>
          <p className="text-gray-600 text-xs uppercase tracking-widest">{t.waitingPlayers}</p>
        </div>

        {/* O'yinchilar ro'yxati */}
        <div className="bg-gray-950 border border-gray-800 rounded-lg p-4 mb-4 min-h-[200px]">
          <div className="text-xs text-gray-600 uppercase tracking-widest mb-3">
            {t.readyPlayers(players.length)} / 12
          </div>
          {players.length === 0 ? (
            <div className="text-gray-700 text-xs text-center py-8">{t.minPlayers}</div>
          ) : (
            <div className="space-y-2">
              {players.map((p, i) => (
                <motion.div
                  key={p.telegramId || i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center gap-3 py-1"
                >
                  {/* Neytral 3D model ikonka - rol ko'rinmaydi */}
                  <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-sm">
                    👤
                  </div>
                  <span className="text-gray-300 text-sm font-medium">{p.name}</span>
                  {i === 0 && (
                    <span className="text-yellow-600 text-xs ml-auto">⭐ Host</span>
                  )}
                  {p.telegramId === localPlayer?.telegramId && (
                    <span className="text-green-700 text-xs ml-auto">(Sen)</span>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Tugmalar */}
        <div className="space-y-3">
          {!localPlayer ? (
            <ApocButton variant="action" onClick={onJoin} className="w-full">
              {t.joinGame}
            </ApocButton>
          ) : null}

          {isHost && players.length >= minPlayers ? (
            <ApocButton variant="danger" onClick={onStart} className="w-full">
              🚀 {t.startGame} ({players.length} o'yinchi)
            </ApocButton>
          ) : isHost ? (
            <div className="text-gray-700 text-xs text-center py-2">
              {t.minPlayers} (hozir {players.length})
            </div>
          ) : localPlayer ? (
            <div className="text-gray-600 text-xs text-center py-2">{t.waitForHost}</div>
          ) : null}

          {localPlayer && (
            <button
              onClick={onLeave}
              className="w-full text-gray-700 text-xs hover:text-red-700 transition-colors py-2"
            >
              ✕ Chiqish
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ===================== JOKER TANLOVI MODALI =====================
// [YANGI] 1-raund boshida Jokerga ko'rsatiladi
function JokerChoiceModal({ isOpen, onChoose }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-gray-950 border-2 border-purple-700 rounded-xl p-8 max-w-xs w-full text-center mx-4"
        style={{ boxShadow: '0 0 40px #a855f740' }}
      >
        <div className="text-5xl mb-4">🃏</div>
        <h2 className="text-xl font-black text-purple-400 tracking-widest mb-2">JOKER</h2>
        <p className="text-gray-500 text-xs mb-8 leading-relaxed">
          Siz yashirin Joker rolisiz.<br />
          Qaysi tomonga o'tishni tanlang.<br />
          <span className="text-gray-700">(Bu tanlov guruhga anonim e'lon qilinadi)</span>
        </p>
        <div className="grid grid-cols-2 gap-3">
          <ApocButton
            variant="success"
            onClick={() => onChoose(TEAMS.YAXSHI)}
            className="flex flex-col items-center gap-1 py-4"
          >
            <span className="text-xl">☀️</span>
            <span className="text-xs">Yaxshi Jamoa</span>
          </ApocButton>
          <ApocButton
            variant="danger"
            onClick={() => onChoose(TEAMS.YOMON)}
            className="flex flex-col items-center gap-1 py-4"
          >
            <span className="text-xl">💀</span>
            <span className="text-xs">Yuqori Doira</span>
          </ApocButton>
        </div>
      </motion.div>
    </div>
  );
}

// ===================== OLMOS SOTIB OLISH MODALI =====================
// [YANGI] Telegram Stars orqali to'lov
function DiamondShopModal({ isOpen, onClose, currentDiamonds, t, onBuy }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="bg-gray-950 border border-yellow-900 rounded-xl p-6 max-w-xs w-full mx-4"
      >
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-black text-yellow-400">💎 {t.buyDiamonds}</h2>
          <button onClick={onClose} className="text-gray-600 hover:text-white text-xl">✕</button>
        </div>
        <div className="text-xs text-gray-600 mb-4">
          Hozirgi balans: <span className="text-yellow-400 font-bold">💎 {currentDiamonds}</span>
        </div>
        <div className="space-y-3">
          {DIAMOND_PACKS.map(pack => (
            <motion.button
              key={pack.id}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onBuy(pack)}
              className="w-full flex items-center justify-between bg-gray-900 border border-yellow-900/40 hover:border-yellow-600 rounded-lg px-4 py-3 transition-all"
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">{pack.icon}</span>
                <div className="text-left">
                  <div className="text-yellow-300 font-bold text-sm">+{pack.diamonds} Olmos</div>
                  <div className="text-gray-600 text-xs">{t.diamondsFor(pack.diamonds, pack.stars)}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-white font-bold text-sm">⭐ {pack.stars}</div>
                <div className="text-gray-600 text-xs">{t.stars}</div>
              </div>
            </motion.button>
          ))}
        </div>
        <p className="text-gray-700 text-xs text-center mt-4">
          * Telegram Stars orqali xavfsiz to'lov
        </p>
      </motion.div>
    </div>
  );
}

// ===================== ANONIMLIK: O'YINCHI KARTASI =====================
// [O'ZGARISH] Rol logotipi, jamoa rangi ko'rsatilmaydi
// Faqat Telegram ismi va neytral avatar
function AnonymousPlayerCard({ player, isSelected, onClick, isLocal, showRole }) {
  const isDead = !player.isAlive;
  return (
    <motion.div
      onClick={() => !isDead && onClick && onClick(player)}
      className={`
        relative flex flex-col items-center gap-1 p-2 rounded-lg cursor-pointer select-none
        transition-all duration-200
        ${isSelected ? 'ring-2 ring-red-500 bg-red-950/30' : 'bg-gray-900/40 hover:bg-gray-800/40'}
        ${isDead ? 'opacity-40' : ''}
      `}
      whileHover={!isDead ? { scale: 1.04 } : {}}
      whileTap={!isDead ? { scale: 0.97 } : {}}
    >
      {/* Neytral avatar - barcha o'yinchi uchun bir xil */}
      <div className={`
        w-10 h-10 rounded-full flex items-center justify-center text-lg
        ${isDead ? 'bg-gray-800 grayscale' : 'bg-gray-800'}
        ${isLocal ? 'ring-2 ring-blue-700' : ''}
      `}>
        {isDead ? '💀' : '👤'}
      </div>

      {/* Telegram ismi */}
      <span className={`text-xs font-medium truncate w-full text-center max-w-[72px] ${isDead ? 'text-gray-600' : 'text-gray-300'}`}>
        {player.name}
      </span>

      {/* O'lgan bo'lsa roli oshkor bo'ladi */}
      {isDead && (
        <span className="text-xs text-gray-600 truncate">
          {player.role}
        </span>
      )}

      {/* Faqat o'z rolini ko'radi (isLocal && showRole) */}
      {isLocal && !isDead && showRole && (
        <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-700 flex items-center justify-center text-xs">
          ★
        </div>
      )}
    </motion.div>
  );
}

// ===================== ASOSIY APP =====================

export default function App() {
  // Dastlab til tanlanadi
  const [lang, setLang]             = useState(null);
  const t = lang ? getLocale(lang) : null;

  const [engine]                    = useState(() => new GameEngine());
  const [eventsEngine, setEventsEngine] = useState(null);
  const [gameState, setGameState]   = useState(null);

  // Lobby holati
  const [lobbyPlayers, setLobbyPlayers] = useState([]);
  const [localPlayer, setLocalPlayer]   = useState(null);
  const [isHost, setIsHost]             = useState(false);

  // UI holatlari
  const [showRoleReveal, setShowRoleReveal] = useState(false);
  const [showBlackMarket, setShowBlackMarket] = useState(false);
  const [showDiamondShop, setShowDiamondShop] = useState(false);
  const [showJokerChoice, setShowJokerChoice] = useState(false);
  const [blackMarketItems, setBlackMarketItems] = useState([]);
  const [meteorActive, setMeteorActive]     = useState(false);
  const [panicActive, setPanicActive]       = useState(false);
  const [selectedTarget, setSelectedTarget] = useState(null);
  const [nightActionDone, setNightActionDone] = useState(false);
  const [chatMessages, setChatMessages]     = useState([]);
  const [userInput, setUserInput]           = useState('');

  const shakeControls = useAnimation();

  // Holat sinxronizatsiyasi
  const syncState = useCallback(() => {
    setGameState({ ...engine.state });
    setChatMessages([...engine.state.chatLog]);
    // Joker tanlovi kutilmoqda?
    const local = engine.state.players.find(p => p.isLocal);
    if (local?.role === ROLES.JOKER && local?.jokerChoicePending) {
      setShowJokerChoice(true);
    }
  }, [engine]);

  // Meteor effekti
  const triggerMeteor = useCallback((victim) => {
    setMeteorActive(true);
    audioManager.playMeteor();
    shakeControls.start({ x: [0, -15, 15, -10, 10, -5, 5, 0], transition: { duration: 0.6 } });
    setTimeout(() => setMeteorActive(false), 1200);
  }, [shakeControls]);

  // Vahima effekti
  const triggerPanic = useCallback(() => {
    setPanicActive(true);
    setTimeout(() => setPanicActive(false), 1500);
  }, []);

  // ===================== LOBBY FUNKSIYALARI =====================

  const handleJoin = useCallback(() => {
    const displayName = tgUser
      ? (tgUser.username ? `@${tgUser.username}` : tgUser.first_name)
      : `Mehmon${Math.floor(Math.random() * 1000)}`;
    const telegramId = tgUser?.id?.toString() || `anon_${Date.now()}`;

    const result = engine.joinLobby(telegramId, displayName, true);
    if (result.success) {
      const isFirstPlayer = engine.state.players.length === 1;
      setLocalPlayer({ telegramId, name: displayName });
      setIsHost(isFirstPlayer);
      setLobbyPlayers([...engine.state.players]);
      syncState();
    }
  }, [engine, syncState]);

  const handleLeave = useCallback(() => {
    if (!localPlayer) return;
    engine.leaveLobby(localPlayer.telegramId);
    setLocalPlayer(null);
    setIsHost(false);
    setLobbyPlayers([...engine.state.players]);
  }, [engine, localPlayer]);

  const handleStartGame = useCallback(() => {
    if (!localPlayer) return;
    audioManager.init();

    const evts = new ApocalypseEvents(engine, {
      onMeteor: triggerMeteor,
      onBlackMarket: (items) => {
        setBlackMarketItems(items);
        setShowBlackMarket(true);
      },
      onRadiation: () => {
        shakeControls.start({
          filter: ['brightness(1)', 'brightness(1.4)', 'brightness(0.7)', 'brightness(1)'],
          transition: { duration: 0.8 }
        });
      },
    });
    setEventsEngine(evts);

    const result = engine.startGame(localPlayer.telegramId);
    if (result.success) {
      syncState();
      setShowRoleReveal(true);
      audioManager.transitionToDay();
    }
  }, [engine, localPlayer, triggerMeteor, shakeControls, syncState]);

  // ===================== JOKER TANLOVI =====================

  const handleJokerChoose = useCallback((team) => {
    if (!localPlayer) return;
    const player = engine.getPlayerByTgId(localPlayer.telegramId);
    if (!player) return;
    engine.jokerChooseTeam(player.id, team);
    setShowJokerChoice(false);
    syncState();
  }, [engine, localPlayer, syncState]);

  // ===================== O'YIN HARAKATLARI =====================

  const handleVote = useCallback((targetPlayer) => {
    if (!localPlayer) return;
    const voter = engine.getPlayerByTgId(localPlayer.telegramId);
    if (!voter) return;
    engine.castVote(voter.id, targetPlayer.id);
    audioManager.playVoteCast();
    syncState();
  }, [engine, localPlayer, syncState]);

  const handleNightAction = useCallback((targetPlayer) => {
    if (!localPlayer || nightActionDone) return;
    const actor = engine.getPlayerByTgId(localPlayer.telegramId);
    if (!actor) return;
    const result = engine.performNightAction(actor.id, actor.role, targetPlayer.id);
    if (result.success) {
      setNightActionDone(true);
      syncState();
    }
  }, [engine, localPlayer, nightActionDone, syncState]);

  const handlePanic = useCallback(() => {
    if (!localPlayer) return;
    const player = engine.getPlayerByTgId(localPlayer.telegramId);
    if (!player) return;
    const result = engine.triggerPanic(player.id);
    if (result.success) {
      triggerPanic();
      audioManager.playVeto?.();
      syncState();
    }
  }, [engine, localPlayer, triggerPanic, syncState]);

  // ===================== QORA BOZOR =====================

  const handleBuyItem = useCallback((itemId) => {
    if (!eventsEngine || !localPlayer) return;
    const player = engine.getPlayerByTgId(localPlayer.telegramId);
    if (!player) return;
    const result = eventsEngine.buyItem(player.id, itemId);
    syncState();
    return result;
  }, [eventsEngine, engine, localPlayer, syncState]);

  // Telegram Stars to'lov (haqiqiy integratsiya bot server tomonida)
  const handleBuyDiamonds = useCallback((pack) => {
    if (tg) {
      // Haqiqiy Telegram Stars to'lovi
      tg.openInvoice?.(`/pay?pack=${pack.id}`, (status) => {
        if (status === 'paid') {
          engine.addDiamonds(localPlayer.telegramId, pack.diamonds);
          syncState();
        }
      });
    } else {
      // Test rejimi
      engine.addDiamonds(localPlayer?.telegramId, pack.diamonds);
      syncState();
      alert(`[TEST] +${pack.diamonds} olmos qo'shildi`);
    }
  }, [engine, localPlayer, syncState]);

  // ===================== FAZA BOSHQARUVI =====================

  const handleEndDay = useCallback(() => {
    const state = engine.state;
    // Ovoz natijalari
    const result = engine.resolveVoting();
    if (result?.vetoAvailable) {
      // VETO mantiqini UI qo'shishi kerak
    }
    const win = engine.checkWinCondition();
    if (win) { syncState(); return; }
    engine.startNight();
    audioManager.transitionToNight();
    setNightActionDone(false);
    setSelectedTarget(null);
    syncState();

    // Hodisani tekshirish
    if (eventsEngine) {
      const event = eventsEngine.checkAndTrigger(state.round);
      if (event) syncState();
    }
  }, [engine, eventsEngine, syncState]);

  const handleEndNight = useCallback(() => {
    engine.resolveNight();
    const win = engine.checkWinCondition();
    if (!win) {
      engine.startDay();
      audioManager.transitionToDay();
    }
    syncState();
  }, [engine, syncState]);

  const handleSendMessage = useCallback(() => {
    if (!userInput.trim() || !localPlayer) return;
    const player = engine.getPlayerByTgId(localPlayer.telegramId);
    const senderName = player?.name || localPlayer.name;
    engine.addChat(senderName, userInput.trim(), 'player');
    setUserInput('');
    syncState();
  }, [engine, localPlayer, userInput, syncState]);

  // ===================== RENDER =====================

  // 1. Til tanlanmagan
  if (!lang) return <LangSelect onSelect={setLang} />;

  const phase = gameState?.phase || engine.state.phase;
  const players = gameState?.players || [];
  const alivePlayers = players.filter(p => p.isAlive);
  const localEnginePlayer = players.find(p => p.telegramId === localPlayer?.telegramId);
  const isYuqoriDoira = localEnginePlayer?.role === ROLES.YUQORI_DOIRA;

  // 2. Lobby
  if (phase === PHASES.LOBBY) {
    return (
      <>
        <LobbyScreen
          players={lobbyPlayers}
          isHost={isHost}
          localPlayer={localPlayer}
          t={t}
          onJoin={handleJoin}
          onStart={handleStartGame}
          onLeave={handleLeave}
        />
      </>
    );
  }

  // 3. O'yin ekrani
  return (
    <div className="fixed inset-0 bg-black text-gray-300 flex flex-col overflow-hidden"
      style={{ fontFamily: "'Courier New', monospace" }}>

      {/* EFFEKTLAR */}
      <PanicOverlay active={panicActive} />
      <MeteorParticles active={meteorActive} />

      {/* TUNDA QORONG'ULIK */}
      <AnimatePresence>
        {phase === PHASES.NIGHT && (
          <motion.div
            className="fixed inset-0 z-30 pointer-events-none"
            style={{ background: 'linear-gradient(to bottom, #000000cc 0%, #00000066 100%)' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 2 }}
          />
        )}
      </AnimatePresence>

      {/* HEADER */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-gray-900 bg-black/50 backdrop-blur-sm z-10">
        <div className="flex items-center gap-3">
          <span className="text-red-600 text-lg">☢️</span>
          <span className="text-xs text-gray-600 uppercase tracking-widest">
            {phase === PHASES.DAY ? t.dayPhase : phase === PHASES.NIGHT ? t.nightPhase : phase === PHASES.VOTING ? t.votingPhase : phase}
          </span>
          <span className="text-gray-700 text-xs">— {t.round} {gameState?.round || 1}</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Olmos balansi */}
          {localEnginePlayer && (
            <button
              onClick={() => setShowDiamondShop(true)}
              className="text-yellow-500 text-xs font-bold hover:text-yellow-300 transition-colors flex items-center gap-1"
            >
              💎 {localEnginePlayer.diamonds}
            </button>
          )}
          {/* Vahima tugmasi - faqat Yuqori Doira uchun, tunda */}
          {isYuqoriDoira && phase === PHASES.NIGHT && !localEnginePlayer?.hasPanicUsed && (
            <ApocButton variant="danger" onClick={handlePanic} className="text-xs py-1 px-2">
              ⚠️ VAHIMA
            </ApocButton>
          )}
          <button
            onClick={() => audioManager.toggle()}
            className="text-gray-700 hover:text-gray-400 text-sm transition-colors"
          >
            🔇
          </button>
        </div>
      </div>

      {/* ASOSIY KONTENT */}
      <div className="flex flex-1 overflow-hidden">

        {/* CHAP: O'YINCHILAR ARENASI */}
        <div className="w-44 border-r border-gray-900 flex flex-col overflow-hidden bg-black/20">
          <div className="p-2 border-b border-gray-900">
            <div className="text-xs text-gray-700 uppercase tracking-widest">
              {t.alive}: {alivePlayers.length}
            </div>
          </div>
          <div className="flex-1 p-2 grid grid-cols-2 gap-2 overflow-y-auto content-start"
            style={{ scrollbarWidth: 'thin' }}>
            {players.map(player => (
              <AnonymousPlayerCard
                key={player.id}
                player={player}
                isSelected={selectedTarget?.id === player.id}
                isLocal={player.telegramId === localPlayer?.telegramId}
                showRole={true}
                onClick={(p) => {
                  if (p.isAlive && p.telegramId !== localPlayer?.telegramId) {
                    setSelectedTarget(prev => prev?.id === p.id ? null : p);
                    audioManager.playHover();
                  }
                }}
              />
            ))}
          </div>

          {/* HARAKAT PANELI */}
          <div className="border-t border-gray-900 p-2 space-y-2">
            {phase === PHASES.DAY || phase === PHASES.VOTING ? (
              <>
                {selectedTarget && (
                  <ApocButton variant="danger" onClick={() => handleVote(selectedTarget)} className="w-full text-xs py-1">
                    🗳️ {t.voteFor(selectedTarget.name)}
                  </ApocButton>
                )}
                <ApocButton variant="success" onClick={handleEndDay} className="w-full text-xs py-1">
                  ☀️→🌑 Tun
                </ApocButton>
              </>
            ) : phase === PHASES.NIGHT ? (
              <>
                {!nightActionDone ? (
                  <>
                    {selectedTarget && localEnginePlayer && (
                      <ApocButton variant="action" onClick={() => handleNightAction(selectedTarget)} className="w-full text-xs py-1">
                        🎯 {selectedTarget.name}
                      </ApocButton>
                    )}
                    {localEnginePlayer?.isSilenced && (
                      <div className="text-purple-500 text-xs text-center">{t.silenced}</div>
                    )}
                  </>
                ) : (
                  <div className="text-green-700 text-xs text-center">{t.actionDone}</div>
                )}
                <ApocButton variant="ghost" onClick={handleEndNight} className="w-full text-xs py-1">
                  🌑→☀️ Tong
                </ApocButton>
              </>
            ) : null}
          </div>
        </div>

        {/* O'RTA + O'NG: CHAT */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* O'z rol paneli */}
          {localEnginePlayer && phase !== PHASES.GAMEOVER && (
            <div className="px-4 py-2 border-b border-gray-900 bg-gray-950/50 text-xs flex items-center gap-2">
              <span className="text-gray-600">{t.yourRole}:</span>
              <span className="font-bold" style={{ color: '#fbbf24' }}>
                {localEnginePlayer.role}
              </span>
              <span className="text-gray-700">({localEnginePlayer.team})</span>
              {/* Inventar ikonkalari */}
              {localEnginePlayer.inventory?.filter(i => !i.used).map(item => (
                <span key={item.id} title={item.name}>{item.icon}</span>
              ))}
            </div>
          )}

          <div className="text-xs text-gray-700 uppercase tracking-widest px-4 py-2 border-b border-gray-900">
            {t.chatLog}
          </div>

          <ChatLog messages={chatMessages} className="flex-1 p-4 text-xs" />

          <div className="border-t border-gray-900 p-3 flex gap-2">
            <input
              type="text"
              value={userInput}
              onChange={e => setUserInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSendMessage()}
              placeholder={t.typeMessage}
              className="flex-1 bg-gray-950 border border-gray-800 rounded px-3 py-2 text-xs text-gray-300 outline-none focus:border-red-900 transition-colors"
              style={{ caretColor: '#b91c1c' }}
              disabled={phase === PHASES.NIGHT && localEnginePlayer?.isSilenced}
            />
            <ApocButton variant="danger" onClick={handleSendMessage} className="px-3 py-2 text-xs">⚡</ApocButton>
          </div>
        </div>
      </div>

      {/* ROL REVEAL MODALI */}
      {showRoleReveal && localEnginePlayer && (
        <RoleRevealCard player={localEnginePlayer} onClose={() => setShowRoleReveal(false)} />
      )}

      {/* JOKER TANLOVI */}
      <JokerChoiceModal isOpen={showJokerChoice} onChoose={handleJokerChoose} />

      {/* QORA BOZOR */}
      <BlackMarketModal
        isOpen={showBlackMarket}
        items={blackMarketItems}
        playerDiamonds={localEnginePlayer?.diamonds || 0}
        onBuy={handleBuyItem}
        onClose={() => setShowBlackMarket(false)}
        t={t}
      />

      {/* OLMOS DO'KONI */}
      <DiamondShopModal
        isOpen={showDiamondShop}
        onClose={() => setShowDiamondShop(false)}
        currentDiamonds={localEnginePlayer?.diamonds || 0}
        t={t}
        onBuy={handleBuyDiamonds}
      />

      {/* GAME OVER - 3D G'ALABA EKRANI */}
      {phase === PHASES.GAMEOVER && gameState && (
        <GameOverScreen3D
          winner={gameState.winner}
          players={gameState.players}
          localPlayer={localEnginePlayer}
          t={t}
          onRestart={() => window.location.reload()}
        />
      )}
    </div>
  );
}
