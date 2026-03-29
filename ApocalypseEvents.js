// ============================================================
// APOKALIPSIS - ApocalypseEvents.js  [YANGILANGAN v2.0]
// Olmos valyutasi + Real mexanikali qora bozor buyumlari
// ============================================================

export const EVENT_TYPES = {
  METEOR:     'METEOR',
  QORA_BOZOR: 'QORA_BOZOR',
  RADIATSIYA: 'RADIATSIYA',
};

// ===================== QORA BOZOR BUYUMLARI =====================
// [O'ZGARISH]: Ochko → Olmos, yangi mexanikalar
export const SHOP_ITEMS = [
  {
    id: 'zirh',
    name: 'Zirh',
    description: 'Keyingi tungi hujumdan bir marta himoya qiladi. Hujum sodir bo\'lsa, AVTOMATIK ishga tushadi.',
    price: 150,           // Olmos narxi
    icon: '🛡️',
    effect: 'protect_once',
  },
  {
    id: 'rantgen',
    name: 'Rantgen',
    description: 'Istalgan bir o\'yinchining jamoasini va rolini aniqlaydi.',
    price: 200,
    icon: '📡',
    effect: 'scan',
  },
  {
    id: 'niqob',
    name: 'Niqob',
    description: 'Keyingi Tergovchi tekshiruvida siz "Yaxshi" ko\'rinasiz (haqiqiy rolingizdan qat\'i nazar).',
    price: 250,
    icon: '🎭',
    effect: 'disguise',
  },
  {
    id: 'valkiriya',
    name: 'Valkiriya',
    description: 'O\'yin davomida 1 marta o\'limda AVTOMATIK tirilish. Tirilganda roli oshkor bo\'lmaydi.',
    price: 350,
    icon: '⚔️',
    effect: 'auto_revive',
  },
  {
    id: 'portlovchi',
    name: 'Portlovchi Kapsula',
    description: 'Tunda o\'ldirilayotganda, o\'ldiruvchini ham o\'chiradi (faqat 1 marta).',
    price: 500,
    icon: '💥',
    effect: 'explosive',
  },
];

// Olmos paketlari (Telegram Stars bilan)
export const DIAMOND_PACKS = [
  { id: 'pack_small',  diamonds: 50,   stars: 1,  label: '💎 50 Olmos',   icon: '💎' },
  { id: 'pack_medium', diamonds: 200,  stars: 3,  label: '💎 200 Olmos',  icon: '💎💎' },
  { id: 'pack_large',  diamonds: 500,  stars: 5,  label: '💎 500 Olmos',  icon: '💎💎💎' },
  { id: 'pack_mega',   diamonds: 1500, stars: 10, label: '💎 1500 Olmos', icon: '👑' },
];

// ============================================================
// HODISALAR MOTORI
// ============================================================
export class ApocalypseEvents {
  constructor(gameEngine, callbacks = {}) {
    this.engine      = gameEngine;
    this.callbacks   = callbacks; // { onMeteor, onBlackMarket, onRadiation, onPanic }
    this.lastEventRound = 0;
  }

  // Har 3 raundda tekshirish
  checkAndTrigger(round) {
    if (round % 3 !== 0 || round === this.lastEventRound) return null;
    this.lastEventRound = round;
    const events = [EVENT_TYPES.METEOR, EVENT_TYPES.QORA_BOZOR, EVENT_TYPES.RADIATSIYA];
    const chosen = events[Math.floor(Math.random() * events.length)];
    return this.triggerEvent(chosen);
  }

  triggerEvent(type) {
    const state = this.engine.getState();
    let result = { type };

    switch (type) {
      case EVENT_TYPES.METEOR: {
        const alive = state.players.filter(p => p.isAlive);
        if (alive.length === 0) break;
        const victim = alive[Math.floor(Math.random() * alive.length)];
        this.engine.eliminatePlayer(victim.id);
        this.engine.addChat('☄️ APOKALIPSIS', `METEOR ZARBA BERDI! ${victim.name} halok bo'ldi!`, 'event');
        result.victim = victim;
        if (this.callbacks.onMeteor) this.callbacks.onMeteor(victim);
        break;
      }

      case EVENT_TYPES.QORA_BOZOR: {
        this.engine.addChat('🛒 QORA BOZOR', "Sirli savdogar paydo bo'ldi! Olmoslaringizni sarflang.", 'event');
        result.shopItems = SHOP_ITEMS;
        if (this.callbacks.onBlackMarket) this.callbacks.onBlackMarket(SHOP_ITEMS);
        break;
      }

      case EVENT_TYPES.RADIATSIYA: {
        this.engine.state.nightBlocked = true;
        this.engine.addChat('☢️ RADIATSIYA', "Radiatsiya to'lqini! Keyingi raundda barcha tungi harakatlar bloklandi!", 'event');
        setTimeout(() => { this.engine.state.nightBlocked = false; }, 1);
        if (this.callbacks.onRadiation) this.callbacks.onRadiation();
        break;
      }

      default: break;
    }
    return result;
  }

  // ===================== QORA BOZOR =====================

  // [O'ZGARISH]: Olmosdan to'lov, inventar GameEngine'da saqlanadi
  buyItem(playerId, itemId) {
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return { success: false, message: 'Mahsulot topilmadi.' };

    const player = this.engine.getPlayer(playerId);
    if (!player) return { success: false, message: "O'yinchi topilmadi." };
    if (player.diamonds < item.price) {
      return { success: false, message: "Olmoslaringiz yetarli emas!" };
    }

    // Olmos yechib olish
    const spent = this.engine.spendDiamonds(playerId, item.price);
    if (!spent.success) return spent;

    // Inventarga qo'shish
    if (!player.inventory) player.inventory = [];
    player.inventory.push({ ...item, used: false });

    this.engine.addChat('🛒 BOZOR', `Siz "${item.name}" ni ${item.price} olmosga sotib oldingiz.`, 'system');
    return { success: true, item, remainingDiamonds: player.diamonds };
  }

  // [O'ZGARISH]: Buyumlarni ishlatish - GameEngine.resolveNight() bilan birgalikda
  useItem(playerId, itemId, targetId = null) {
    const player = this.engine.getPlayer(playerId);
    if (!player) return { success: false };

    const invItem = player.inventory?.find(i => i.id === itemId && !i.used);
    if (!invItem) return { success: false, message: "Narsangizda yo'q yoki allaqachon ishlatilgan." };

    invItem.used = true;

    switch (invItem.effect) {
      case 'protect_once': {
        // Zirh - avtomatik. Qo'lda ham faollashtirish mumkin
        this.engine.addChat('TIZIM', `🛡️ Zirh faollashtirildi! (Keyingi hujumda himoya)`, 'system');
        return { success: true };
      }
      case 'auto_revive': {
        // Valkiriya - GameEngine.resolveNight() da avtomatik tekshiriladi
        this.engine.addChat('TIZIM', "⚔️ Valkiriya tayyor - o'limda avtomatik tirilasiz!", 'system');
        return { success: true };
      }
      case 'scan': {
        // Rantgen - Tergovchi kabi, lekin rolni ham ko'rsatadi
        if (targetId === null) return { success: false, message: 'Maqsad tanlang.' };
        const target = this.engine.getPlayer(targetId);
        if (!target) return { success: false, message: "O'yinchi topilmadi." };
        return {
          success: true,
          data: { name: target.name, team: target.team, role: target.role },
          message: `Rantgen natijasi: ${target.name} — ${target.team} jamoasida (${target.role})`,
        };
      }
      case 'disguise': {
        // Niqob - keyingi Tergovchi tekshiruvida "Yaxshi" ko'rinadi
        player._disguised = true;
        this.engine.addChat('TIZIM', '🎭 Niqob kiydingiz. Keyingi tekshiruvda "Yaxshi" ko\'rinasiz.', 'system');
        return { success: true };
      }
      case 'explosive': {
        // Portlovchi - o'limda o'ldiruvchini ham yo'q qiladi
        player._explosive = true;
        this.engine.addChat('TIZIM', "💥 Portlovchi kapsula faollashtirildi! O'lsangiz, o'ldiruvchi ham ketadi.", 'system');
        return { success: true };
      }
      default:
        return { success: false };
    }
  }

  // ===================== TELEGRAM STARS TO'LOVI =====================

  // [YANGI FUNKSIYA] Invoice yaratish (server tomonida chaqiriladi)
  // Bot server.js da: await bot.api.createInvoiceLink(...)
  createInvoicePayload(packId, userId) {
    const pack = DIAMOND_PACKS.find(p => p.id === packId);
    if (!pack) return null;
    return {
      title: `💎 ${pack.diamonds} Olmos`,
      description: `Apokalipsis o'yinida ${pack.diamonds} olmos sotib olish`,
      payload: JSON.stringify({ packId, userId, diamonds: pack.diamonds }),
      currency: 'XTR',          // Telegram Stars valyutasi
      prices: [{ label: pack.label, amount: pack.stars }],
    };
  }

  // [YANGI FUNKSIYA] To'lov tasdiqlanganda (server webhook'dan chaqiriladi)
  onPaymentSuccess(payload) {
    try {
      const { userId, diamonds } = JSON.parse(payload);
      return this.engine.addDiamonds(userId, diamonds);
    } catch (e) {
      console.error('Payment payload parse error:', e);
      return { success: false };
    }
  }

  getShopItems() { return SHOP_ITEMS; }
  getDiamondPacks() { return DIAMOND_PACKS; }
}

export default ApocalypseEvents;
