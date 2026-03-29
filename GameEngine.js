// ============================================================
// APOKALIPSIS - GameEngine.js  [YANGILANGAN v2.0]
// Haqiqiy o'yinchilar tizimi + Olmos valyutasi + Joker tanlovi
// ============================================================

export const ROLES = {
  HUKUMAT:      'Hukumat',
  QORIQCHI:     'Qoriqchi',
  YUQORI_DOIRA: 'Yuqori Doira',
  JOKER:        'Joker',
  TERGOVCHI:    'Tergovchi',
  ARVOH:        'Arvoh',
  SEHRGAR:      'Sehrgar',
  ASSASSIN:     'Assassin',
  KOZGU:        "Ko'zgu",
  SHIFOKOR:     'Shifokor',
  HAKER:        'Haker',
  XALQ:         'Xalq',
};

export const TEAMS = {
  YAXSHI:  'Yaxshi',
  YOMON:   'Yomon',
  NEYTRAL: 'Neytral',
};

export const PHASES = {
  LOBBY:    'LOBBY',     // ← YANGI: haqiqiy o'yinchilar kutishi
  SETUP:    'SETUP',
  DAY:      'DAY',
  VOTING:   'VOTING',
  NIGHT:    'NIGHT',
  EVENT:    'EVENT',
  GAMEOVER: 'GAMEOVER',
};

export const ROLE_CONFIG = {
  [ROLES.HUKUMAT]:      { team: TEAMS.YAXSHI,  description: '2 ta ovoz kuchi + 1 marta VETO', icon: '⚖️',  color: '#fbbf24' },
  [ROLES.QORIQCHI]:     { team: TEAMS.YAXSHI,  description: 'Har kecha 1 kishini himoya qiladi', icon: '🛡️', color: '#60a5fa' },
  [ROLES.YUQORI_DOIRA]: { team: TEAMS.YOMON,   description: 'Har kecha 1 kishini o\'ldiradi', icon: '💀',   color: '#ef4444' },
  [ROLES.JOKER]:        { team: TEAMS.NEYTRAL, description: '1-raundda jamoa tanlaydi', icon: '🃏',          color: '#a855f7' },
  [ROLES.TERGOVCHI]:    { team: TEAMS.YAXSHI,  description: 'Kechasi jamoani tekshiradi', icon: '🔍',        color: '#34d399' },
  [ROLES.ARVOH]:        { team: TEAMS.YAXSHI,  description: 'O\'lganidan keyin 1 marta ovoz', icon: '👻',   color: '#94a3b8' },
  [ROLES.SEHRGAR]:      { team: TEAMS.YAXSHI,  description: 'Kechasi qobiliyatni bloklaydi', icon: '🌀',    color: '#818cf8' },
  [ROLES.ASSASSIN]:     { team: TEAMS.YOMON,   description: '1 marta o\'ldirish (begunohda o\'zi ham o\'ladi)', icon: '🗡️', color: '#f97316' },
  [ROLES.KOZGU]:        { team: TEAMS.YAXSHI,  description: 'Hujumni dushmanga qaytaradi', icon: '🪞',       color: '#22d3ee' },
  [ROLES.SHIFOKOR]:     { team: TEAMS.YAXSHI,  description: '1 marta o\'lgan odamni tiriltiradi', icon: '💊', color: '#4ade80' },
  [ROLES.HAKER]:        { team: TEAMS.NEYTRAL, description: 'Global anonim xabar yuboradi', icon: '💻',      color: '#2dd4bf' },
  [ROLES.XALQ]:         { team: TEAMS.YAXSHI,  description: 'Faqat kunduzi ovoz beradi', icon: '👤',         color: '#94a3b8' },
};

// ===================== O'YINCHI YARATISH =====================
// [O'ZGARISH]: role icon va roleColor o'chirildi — anonimlik uchun
export function createPlayer(id, telegramId, displayName, role, isLocal = false) {
  return {
    id,
    telegramId,           // Telegram user_id (yoki anon ID)
    name: displayName,    // Telegram ismi (username/first_name)
    role,
    team: ROLE_CONFIG[role].team,
    isLocal,              // true = shu qurilmadagi o'yinchi
    isAlive: true,
    isProtected: false,
    isSilenced: false,
    votes: 0,
    hasUsedVeto: false,
    hasUsedRevive: false,
    hasUsedAssassinate: false,
    ghostVoteUsed: false,
    jokerTeam: null,
    jokerChoicePending: false,  // ← YANGI: Joker tanlovi kutilmoqda
    rank: 'Xalq',
    eliminations: 0,
    // Qora Bozor inventari (har o'yinchi o'zida saqlaydi)
    inventory: [],
    diamonds: 500,        // ← YANGI: Olmos valyutasi (oldingi "ochko" o'rniga)
    // Vahima effekti
    hasPanicUsed: false,   // ← YANGI: Yuqori Doira uchun
  };
}

// ===================== ROLLARNI TAQSIMLASH =====================
// n ta haqiqiy o'yinchi soniga qarab moslashadi (4-12)
export function assignRoles(playerCount) {
  const count = Math.max(4, Math.min(12, playerCount));

  // Minimal jamoa: 4 kishi
  const base = [
    ROLES.YUQORI_DOIRA,  // 1 yomon
    ROLES.HUKUMAT,       // 1 yaxshi (VETO)
    ROLES.TERGOVCHI,     // 1 yaxshi
    ROLES.XALQ,          // 1 neytral
  ];

  // Qo'shimcha rollar (o'yinchi soni oshganda)
  const extra = [
    ROLES.QORIQCHI,
    ROLES.JOKER,
    ROLES.SEHRGAR,
    ROLES.ASSASSIN,
    ROLES.KOZGU,
    ROLES.SHIFOKOR,
    ROLES.HAKER,
    ROLES.ARVOH,
  ];

  const roles = [...base];
  const needed = count - base.length;
  for (let i = 0; i < needed && i < extra.length; i++) {
    roles.push(extra[i]);
  }
  // Agar hali ham kam bo'lsa, XALQ qo'shamiz
  while (roles.length < count) roles.push(ROLES.XALQ);

  // Fisher-Yates shuffle
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  return roles;
}

// ============================================================
// GAME ENGINE
// ============================================================
export class GameEngine {
  constructor() {
    this.state = {
      players: [],
      phase: PHASES.LOBBY,   // ← Lobby'dan boshlanadi
      round: 1,
      dayCount: 0,
      nightActions: {},
      votes: {},
      eliminatedToday: null,
      lastEvent: null,
      chatLog: [],
      winner: null,
      nightBlocked: false,
      pendingVeto: null,
      hostId: null,           // ← YANGI: kim boshladi
      lobbyReady: false,      // ← YANGI: barcha tayyor
    };
  }

  // ===================== LOBBY TIZIMI =====================

  // [YANGI FUNKSIYA] O'yinchi lobby'ga qo'shiladi
  joinLobby(telegramId, displayName, isLocal = false) {
    if (this.state.phase !== PHASES.LOBBY) {
      return { success: false, message: 'O\'yin allaqachon boshlangan!' };
    }
    const maxPlayers = parseInt(process?.env?.MAX_PLAYERS || '12', 10);
    if (this.state.players.length >= maxPlayers) {
      return { success: false, message: `Maksimal ${maxPlayers} o'yinchi!` };
    }
    // Takroriy qo'shilishni tekshirish
    const existing = this.state.players.find(p => p.telegramId === telegramId);
    if (existing) return { success: false, message: 'Siz allaqachon lobby\'dasiz!' };

    const id = this.state.players.length;
    // Birinchi qo'shilgan — xo'jayin
    if (id === 0) this.state.hostId = telegramId;

    // Hozircha rol yo'q — o'yin boshlananda beriladi
    this.state.players.push({
      id,
      telegramId,
      name: displayName,
      role: null,
      team: null,
      isLocal,
      isAlive: true,
      isProtected: false,
      isSilenced: false,
      votes: 0,
      hasUsedVeto: false,
      hasUsedRevive: false,
      hasUsedAssassinate: false,
      ghostVoteUsed: false,
      jokerTeam: null,
      jokerChoicePending: false,
      rank: 'Xalq',
      eliminations: 0,
      inventory: [],
      diamonds: 500,
      hasPanicUsed: false,
    });

    this.addChat('TIZIM', `👤 ${displayName} lobby'ga qo'shildi. (${this.state.players.length} o'yinchi)`, 'system');
    return { success: true, playerId: id };
  }

  // [YANGI FUNKSIYA] Lobby'dan chiqish
  leaveLobby(telegramId) {
    this.state.players = this.state.players.filter(p => p.telegramId !== telegramId);
    // ID larni qayta tartiblaymiz
    this.state.players.forEach((p, i) => { p.id = i; });
    return { success: true };
  }

  // [YANGI FUNKSIYA] O'yinni boshlash — faqat xo'jayin
  startGame(hostTelegramId) {
    const minPlayers = parseInt(process?.env?.MIN_PLAYERS || '4', 10);
    if (this.state.players.length < minPlayers) {
      return { success: false, message: `Kamida ${minPlayers} o'yinchi kerak!` };
    }
    if (this.state.hostId !== hostTelegramId) {
      return { success: false, message: 'Faqat xo\'jayin o\'yinni boshlay oladi!' };
    }

    // Rollarni taqsimlash
    const roles = assignRoles(this.state.players.length);
    this.state.players.forEach((p, i) => {
      p.role = roles[i];
      p.team = ROLE_CONFIG[roles[i]].team;
      // Joker kutadi
      if (p.role === ROLES.JOKER) p.jokerChoicePending = true;
    });

    this.state.phase = PHASES.DAY;
    this.state.lobbyReady = true;
    this.addChat('TIZIM', '⚡ APOKALIPSIS boshlanadi. Omon qoling!', 'system');
    return { success: true, state: this.state };
  }

  // ===================== JOKER TANLOVI =====================

  // [YANGI FUNKSIYA] Joker jamoasini tanlaydi
  jokerChooseTeam(playerId, chosenTeam) {
    const joker = this.getPlayer(playerId);
    if (!joker || joker.role !== ROLES.JOKER) {
      return { success: false, message: 'Siz Joker emassiz!' };
    }
    if (!joker.jokerChoicePending) {
      return { success: false, message: 'Joker tanlovini allaqachon qildingiz!' };
    }
    if (chosenTeam !== TEAMS.YAXSHI && chosenTeam !== TEAMS.YOMON) {
      return { success: false, message: 'Noto\'g\'ri jamoa!' };
    }

    joker.jokerTeam = chosenTeam;
    joker.team = chosenTeam;
    joker.jokerChoicePending = false;

    // Guruhga anonim e'lon
    this.addChat('TIZIM', `🃏 Joker o'z jamoasini tanladi! (Nomi oshkor emas)`, 'system');
    return { success: true, team: chosenTeam };
  }

  // ===================== VAHIMA (PANIC) =====================

  // [YANGI FUNKSIYA] Yuqori Doira vakili vahima tugmasini bosadi
  triggerPanic(playerId) {
    const player = this.getPlayer(playerId);
    if (!player || player.role !== ROLES.YUQORI_DOIRA) {
      return { success: false };
    }
    if (player.hasPanicUsed) {
      return { success: false, message: 'Vahima allaqachon ishlatilgan!' };
    }
    if (this.state.phase !== PHASES.NIGHT) {
      return { success: false, message: 'Vahima faqat tunda ishlatiladi!' };
    }

    player.hasPanicUsed = true;
    this.addChat('TIZIM', '⚠️ [VAHIMA] Yuqori Doira faollashdi! Hammaning ekrani miltillayapti!', 'event');
    return { success: true, panic: true };
  }

  // ===================== OLMOS IQTISODIYOTI =====================

  // [YANGI FUNKSIYA] Olmos qo'shish (to'lov orqali yoki o'yin mukofoti)
  addDiamonds(telegramId, amount) {
    const player = this.state.players.find(p => p.telegramId === telegramId);
    if (!player) return { success: false };
    player.diamonds += amount;
    this.addChat('TIZIM', `💎 ${player.name} ga +${amount} olmos berildi.`, 'system');
    return { success: true, newBalance: player.diamonds };
  }

  // [YANGI FUNKSIYA] Olmos yechib olish
  spendDiamonds(playerId, amount) {
    const player = this.getPlayer(playerId);
    if (!player) return { success: false };
    if (player.diamonds < amount) return { success: false, message: 'Olmoslaringiz yetarli emas!' };
    player.diamonds -= amount;
    return { success: true, newBalance: player.diamonds };
  }

  // ===================== FAZALAR =====================

  startNight() {
    this.state.phase = PHASES.NIGHT;
    this.state.dayCount++;
    this.state.players.forEach(p => { p.isProtected = false; p.isSilenced = false; });
    this.state.nightActions = {};
    this.addChat('TIZIM', `🌑 Tun ${this.state.round} boshlandi. Tungi harakatlar amalga oshirilmoqda...`, 'system');
    return this.state;
  }

  startDay() {
    this.state.phase = PHASES.DAY;
    this.state.votes = {};
    this.state.eliminatedToday = null;
    this.addChat('TIZIM', `☀️ Kun ${this.state.round} boshlanadi. Muhokama qiling!`, 'system');
    return this.state;
  }

  // ===================== TUNGI HARAKATLAR =====================

  performNightAction(actorId, action, targetId) {
    if (this.state.nightBlocked) {
      this.addChat('TIZIM', '⚠️ Radiatsiya! Barcha tungi harakatlar bloklandi.', 'event');
      return { success: false, message: 'Radiatsiya tufayli harakatlar bloklandi!' };
    }

    const actor = this.getPlayer(actorId);
    const target = this.getPlayer(targetId);
    if (!actor || !target || !actor.isAlive) return { success: false };
    if (actor.isSilenced) return { success: false, message: `${actor.name} jim qilingan!` };

    this.state.nightActions[actorId] = { action, targetId };

    switch (actor.role) {
      case ROLES.QORIQCHI:
        target.isProtected = true;
        this.addChat('TIZIM', `🛡️ Qoriqchi kimnidir himoya qildi.`, 'system');
        break;
      case ROLES.YUQORI_DOIRA:
        this.state.nightActions[actorId] = { action: 'kill', targetId };
        this.addChat('TIZIM', `💀 Yuqori Doira buyruq berdi.`, 'system');
        break;
      case ROLES.TERGOVCHI: {
        const result = ROLE_CONFIG[target.role].team;
        return { success: true, message: `Tergovchi natijasi: ${target.name} - ${result} jamoasida.`, data: { team: result } };
      }
      case ROLES.SEHRGAR:
        target.isSilenced = true;
        this.addChat('TIZIM', `🌀 Sehrgar kimnidir jim qildi.`, 'system');
        break;
      case ROLES.ASSASSIN:
        if (!actor.hasUsedAssassinate) {
          this.state.nightActions[actorId] = { action: 'assassinate', targetId };
          actor.hasUsedAssassinate = true;
        }
        break;
      case ROLES.SHIFOKOR:
        if (!actor.hasUsedRevive) {
          this.state.nightActions[actorId] = { action: 'revive', targetId };
        }
        break;
      case ROLES.HAKER:
        this.state.nightActions[actorId] = { action: 'hack', targetId, message: action };
        break;
      default:
        break;
    }
    return { success: true };
  }

  // ===================== TUN NATIJALARINI HISOBLASH =====================

  resolveNight() {
    const results = [];
    const actions = this.state.nightActions;
    const kozgu = this.state.players.find(p => p.role === ROLES.KOZGU && p.isAlive);

    // Yuqori Doira o'ldirish
    const doiraAction = Object.values(actions).find(a => a.action === 'kill');
    if (doiraAction) {
      const target = this.getPlayer(doiraAction.targetId);
      if (target && target.isAlive) {
        if (target.isProtected) {
          results.push({ type: 'protected', player: target });
          this.addChat('TIZIM', `🛡️ ${target.name} himoya ostida edi - omon qoldi!`, 'system');
        } else if (kozgu && kozgu.id === target.id) {
          const killer = this.state.players.find(p => p.role === ROLES.YUQORI_DOIRA && p.isAlive);
          if (killer) {
            killer.isAlive = false;
            results.push({ type: 'mirror', player: target, reflectedTo: killer });
            this.addChat('TIZIM', `🪞 Ko'zgu hujumni qaytardi! ${killer.name} halok bo'ldi.`, 'system');
          }
        } else {
          // Qora bozor Zirhi tekshiruvi
          const armor = target.inventory?.find(i => i.effect === 'protect_once' && !i.used);
          if (armor) {
            armor.used = true;
            results.push({ type: 'armor_protected', player: target });
            this.addChat('TIZIM', `🛡️ ${target.name} ning Zirhи uni himoya qildi!`, 'system');
          } else {
            // Valkiriya tekshiruvi
            const valkiriya = target.inventory?.find(i => i.effect === 'auto_revive' && !i.used);
            if (valkiriya) {
              valkiriya.used = true;
              results.push({ type: 'auto_revived', player: target });
              this.addChat('TIZIM', `⚔️ ${target.name} Valkiriya bilan tirildi!`, 'system');
            } else {
              target.isAlive = false;
              results.push({ type: 'killed', player: target });
              this.addChat('TIZIM', `💀 ${target.name} tungi hujumda halok bo'ldi.`, 'death');
            }
          }
        }
      }
    }

    // Assassin
    const assassinAction = Object.values(actions).find(a => a.action === 'assassinate');
    if (assassinAction) {
      const target = this.getPlayer(assassinAction.targetId);
      const assassin = this.state.players.find(p => p.role === ROLES.ASSASSIN);
      if (target && target.isAlive && assassin) {
        if (target.team === TEAMS.YAXSHI || target.team === TEAMS.NEYTRAL) {
          target.isAlive = false;
          assassin.isAlive = false;
          results.push({ type: 'assassin_backfire', player: target, assassin });
          this.addChat('TIZIM', `🗡️ Assassin begunohni o'ldirdi! Ikkisi ham halok bo'ldi.`, 'death');
        } else {
          target.isAlive = false;
          results.push({ type: 'assassinated', player: target });
          this.addChat('TIZIM', `🗡️ Assassin maqsadini yo'q qildi.`, 'death');
        }
      }
    }

    // Shifokor tiriltirish
    const reviveAction = Object.values(actions).find(a => a.action === 'revive');
    if (reviveAction) {
      const target = this.getPlayer(reviveAction.targetId);
      const doc = this.state.players.find(p => p.role === ROLES.SHIFOKOR);
      if (target && !target.isAlive && doc && !doc.hasUsedRevive) {
        target.isAlive = true;
        doc.hasUsedRevive = true;
        results.push({ type: 'revived', player: target });
        this.addChat('TIZIM', `💊 Shifokor mo'jiza ko'rsatdi! Kimdir tirildi!`, 'system');
      }
    }

    // Haker xabari
    const hackAction = Object.values(actions).find(a => a.action === 'hack');
    if (hackAction) {
      this.addChat('[TIZIM XABARI]', hackAction.message || "⚡ Anonim ma'lumot oshkor qilindi.", 'hack');
    }

    this.state.round++;
    return results;
  }

  // ===================== OVOZ BERISH =====================

  castVote(voterId, targetId) {
    const voter = this.getPlayer(voterId);
    const target = this.getPlayer(targetId);
    if (!voter || !target) return;
    if (!voter.isAlive) {
      if (voter.role === ROLES.ARVOH && !voter.ghostVoteUsed) {
        voter.ghostVoteUsed = true;
      } else return;
    }
    const oldTarget = this.state.votes[voterId];
    if (oldTarget !== undefined) {
      const old = this.getPlayer(oldTarget);
      if (old) old.votes = Math.max(0, old.votes - (voter.role === ROLES.HUKUMAT ? 2 : 1));
    }
    this.state.votes[voterId] = targetId;
    target.votes += voter.role === ROLES.HUKUMAT ? 2 : 1;
    this.addChat(voter.name, `${voter.name} ovoz berdi.`, 'vote');
    return this.state.votes;
  }

  resolveVoting() {
    const alivePlayers = this.state.players.filter(p => p.isAlive);
    if (alivePlayers.length === 0) return null;
    let maxVotes = 0;
    let eliminated = null;
    alivePlayers.forEach(p => {
      if (p.votes > maxVotes) { maxVotes = p.votes; eliminated = p; }
    });
    if (!eliminated || maxVotes === 0) return null;
    const hukumat = this.state.players.find(p => p.role === ROLES.HUKUMAT && p.isAlive);
    if (hukumat && !hukumat.hasUsedVeto) {
      this.state.pendingVeto = eliminated;
      return { eliminated, vetoAvailable: true };
    }
    this.eliminatePlayer(eliminated.id);
    return { eliminated, vetoAvailable: false };
  }

  useVeto(use) {
    const target = this.state.pendingVeto;
    const hukumat = this.state.players.find(p => p.role === ROLES.HUKUMAT && p.isAlive);
    if (!target || !hukumat) return;
    hukumat.hasUsedVeto = true;
    this.state.pendingVeto = null;
    if (use) {
      target.votes = 0;
      this.addChat('TIZIM', `⚖️ Hukumat VETO ishlatdi! ${target.name} qutqarildi!`, 'system');
      return { saved: true, player: target };
    } else {
      this.eliminatePlayer(target.id);
      return { saved: false, player: target };
    }
  }

  eliminatePlayer(playerId) {
    const player = this.getPlayer(playerId);
    if (!player) return;
    player.isAlive = false;
    this.state.eliminatedToday = player;
    // [O'ZGARISH] Rol o'limda oshkor bo'ladi
    this.addChat('TIZIM', `☠️ ${player.name} (${player.role}) o'yindan chetlatildi.`, 'death');
    this.state.players.forEach(p => { p.votes = 0; });
    this.state.votes = {};
  }

  // ===================== G'ALABA SHARTLARI =====================

  checkWinCondition() {
    const alive = this.state.players.filter(p => p.isAlive);
    const evil  = alive.filter(p => p.team === TEAMS.YOMON || (p.role === ROLES.JOKER && p.jokerTeam === TEAMS.YOMON));
    const good  = alive.filter(p => p.team === TEAMS.YAXSHI || (p.role === ROLES.JOKER && p.jokerTeam === TEAMS.YAXSHI));

    if (evil.length === 0) {
      this.state.winner = TEAMS.YAXSHI;
      this.state.phase  = PHASES.GAMEOVER;
      this.addChat('TIZIM', "🏆 YAXSHI JAMOA G'ALABA QOZONDI! Apokalipsis to'xtadi!", 'win');
      this.assignRanks(TEAMS.YAXSHI);
      return TEAMS.YAXSHI;
    }
    if (evil.length >= good.length) {
      this.state.winner = TEAMS.YOMON;
      this.state.phase  = PHASES.GAMEOVER;
      this.addChat('TIZIM', "💀 YUQORI DOIRA ZAFARLI BO'LDI! Apokalipsis barcha yutdi!", 'lose');
      this.assignRanks(TEAMS.YOMON);
      return TEAMS.YOMON;
    }
    return null;
  }

  assignRanks(winnerTeam) {
    this.state.players.forEach((p, i) => {
      if (p.isAlive && p.team === winnerTeam) {
        if (i === 0) p.rank = "Buyuk G'olib";
        else if (i < 3) p.rank = 'Afsona';
        else p.rank = 'Marshal';
      }
    });
  }

  // ===================== YORDAMCHI FUNKSIYALAR =====================

  getPlayer(id) { return this.state.players.find(p => p.id === id); }
  getPlayerByTgId(tgId) { return this.state.players.find(p => p.telegramId === tgId); }
  getAlivePlayers() { return this.state.players.filter(p => p.isAlive); }

  addChat(sender, message, type = 'normal') {
    this.state.chatLog.push({
      id: Date.now() + Math.random(),
      sender,
      message,
      type,
      timestamp: new Date().toLocaleTimeString('uz-UZ'),
    });
  }

  getState() { return { ...this.state }; }
}

export default GameEngine;
