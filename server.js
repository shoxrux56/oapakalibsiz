// ============================================================
// APOKALIPSIS - server.js  [YANGI]
// Telegram Bot + Stars to'lov + CORS + .env sozlamalari
// ============================================================

import 'dotenv/config';
import { Bot, webhookCallback } from 'grammy';
import express from 'express';
import cors from 'cors';

// ===================== KONFIGURATSIYA =====================
const TOKEN   = process.env.TELEGRAM_BOT_TOKEN;
const PORT    = parseInt(process.env.PORT || '3000', 10);
const WEBAPP  = process.env.WEBAPP_URL || 'http://localhost:5173';
const ORIGINS = (process.env.ALLOWED_ORIGINS || WEBAPP).split(',').map(s => s.trim());

if (!TOKEN) {
  console.error('❌ TELEGRAM_BOT_TOKEN .env faylida topilmadi!');
  process.exit(1);
}

// ===================== BOT YARATISH =====================
const bot = new Bot(TOKEN);

// ===================== TIL XABARLARI =====================
// Minimal /start xabari (locales.js dan to'liq versiya)
const LANG_BUTTONS = [
  [{ text: "🇺🇿 O'zbek", callback_data: 'lang_uz' }, { text: '🇷🇺 Русский', callback_data: 'lang_ru' }],
  [{ text: '🇺🇸 English', callback_data: 'lang_en' }, { text: '🇹🇷 Türkçe',  callback_data: 'lang_tr' }],
  [{ text: '🇪🇸 Español', callback_data: 'lang_es' }, { text: '🇩🇪 Deutsch',  callback_data: 'lang_de' }],
  [{ text: '🇫🇷 Français', callback_data: 'lang_fr' }, { text: '🇸🇦 العربية', callback_data: 'lang_ar' }],
  [{ text: '🇨🇳 中文',  callback_data: 'lang_zh' }],
];

// ===================== BOT HANDLERLAR =====================

// /start - til tanlash
bot.command('start', async (ctx) => {
  await ctx.reply(
    '☢️ *APOKALIPSIS*\n\nTilni tanlang / Choose your language:',
    {
      parse_mode: 'Markdown',
      reply_markup: { inline_keyboard: LANG_BUTTONS },
    }
  );
});

// Til tanlash callback
bot.on('callback_query:data', async (ctx) => {
  const data = ctx.callbackQuery.data;

  if (data.startsWith('lang_')) {
    const lang = data.replace('lang_', '');
    await ctx.answerCallbackQuery();

    // Web App ni ochish
    await ctx.reply(
      `✅ Til tanlandi!\n\n⚡ O'yinni boshlash uchun tugmani bosing:`,
      {
        reply_markup: {
          inline_keyboard: [[{
            text: '🎮 APOKALIPSIS — O\'YNASH',
            web_app: { url: `${WEBAPP}?lang=${lang}` },
          }]],
        },
      }
    );
  }
});

// ===================== TELEGRAM STARS TO'LOV =====================

// Pre-checkout: to'lovni tasdiqlash
bot.on('pre_checkout_query', async (ctx) => {
  // Har doim tasdiqlash (real app da validatsiya qo'shing)
  await ctx.answerPreCheckoutQuery(true);
});

// Muvaffaqiyatli to'lov
bot.on('message:successful_payment', async (ctx) => {
  const payment = ctx.message.successful_payment;
  const payload = payment.invoice_payload;

  try {
    const { packId, userId, diamonds } = JSON.parse(payload);

    // Bu yerda DB ga yozish kerak (hozir faqat log)
    console.log(`✅ TO'LOV: user=${userId}, pack=${packId}, diamonds=${diamonds}`);

    // Web App ga xabar yuborish (agar ochiq bo'lsa)
    await ctx.reply(
      `💎 +${diamonds} olmos hisobingizga qo'shildi!\n\nO'yinda ko'rish uchun o'yinni qayta oching.`,
      {
        reply_markup: {
          inline_keyboard: [[{
            text: '🎮 O\'YINGA QAYTISH',
            web_app: { url: WEBAPP },
          }]],
        },
      }
    );
  } catch (e) {
    console.error('Payment processing error:', e);
    await ctx.reply('❌ To\'lov qayta ishlashda xato yuz berdi. Admin bilan bog\'laning.');
  }
});

// ===================== EXPRESS API =====================
const app = express();

// CORS sozlamalari
app.use(cors({
  origin: (origin, callback) => {
    // Localhost va ORIGINS ro'yxatiga ruxsat berish
    if (!origin || ORIGINS.includes(origin) || origin.startsWith('http://localhost')) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: ${origin} ruxsat etilmagan`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());

// ===================== TO'LOV ENDPOINT =====================
// Web App bu endpointga so'rov yuboradi → bot invoice yaratadi
app.post('/api/create-invoice', async (req, res) => {
  const { packId, userId, chatId } = req.body;
  if (!packId || !userId || !chatId) {
    return res.status(400).json({ error: 'packId, userId, chatId required' });
  }

  // Paketlarni .env dan o'qish
  const PACKS = {
    pack_small:  { diamonds: 50,   stars: 1  },
    pack_medium: { diamonds: 200,  stars: 3  },
    pack_large:  { diamonds: 500,  stars: 5  },
    pack_mega:   { diamonds: 1500, stars: 10 },
  };

  const pack = PACKS[packId];
  if (!pack) return res.status(400).json({ error: 'Noto\'g\'ri paket ID' });

  try {
    // Telegram Stars invoice link yaratish
    const invoiceLink = await bot.api.createInvoiceLink(
      `💎 ${pack.diamonds} Olmos`,
      `Apokalipsis o'yinida ${pack.diamonds} olmos`,
      JSON.stringify({ packId, userId, diamonds: pack.diamonds }),
      'XTR',  // Telegram Stars
      [{ label: `${pack.diamonds} Olmos`, amount: pack.stars }]
    );

    res.json({ success: true, invoiceLink });
  } catch (e) {
    console.error('Invoice yaratish xatosi:', e);
    res.status(500).json({ error: 'Invoice yaratishda xato' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ===================== SERVERNI ISHGA TUSHIRISH =====================
async function main() {
  console.log('🚀 APOKALIPSIS Server ishga tushmoqda...');

  if (process.env.NODE_ENV === 'production') {
    // Production: webhook mode
    const WEBHOOK_URL = process.env.WEBHOOK_URL;
    if (!WEBHOOK_URL) {
      console.error('❌ WEBHOOK_URL .env da topilmadi!');
      process.exit(1);
    }
    app.use('/webhook', webhookCallback(bot, 'express'));
    await bot.api.setWebhook(`${WEBHOOK_URL}/webhook`);
    console.log(`✅ Webhook: ${WEBHOOK_URL}/webhook`);
  } else {
    // Development: long polling
    bot.start();
    console.log('✅ Bot long-polling rejimida ishlamoqda');
    console.log('💡 Production uchun NODE_ENV=production va WEBHOOK_URL ni .env ga qo\'shing');
  }

  app.listen(PORT, () => {
    console.log(`✅ API Server: http://localhost:${PORT}`);
    console.log(`✅ Web App URL: ${WEBAPP}`);
    console.log(`✅ CORS: ${ORIGINS.join(', ')}`);
  });
}

main().catch(err => {
  console.error('❌ Server xatosi:', err);
  process.exit(1);
});

export default app;
