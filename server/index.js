'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const { MongoClient } = require('mongodb');
const { z } = require('zod');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || 'nosql_injection_lab';

if (!MONGODB_URI) {
  console.error('Missing required environment variable: MONGODB_URI');
  process.exit(1);
}

const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGIN || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
);

// CORS is limited to the Pages origin configured in Render.
// Requests without an Origin header are allowed for health checks / curl.
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin) || origin.startsWith('http://localhost:')) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}));

app.use(helmet());
app.use(express.json({ limit: '8kb', strict: true }));
app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Sorğu limiti keçildi. Bir az sonra yenidən yoxlayın.' }
}));

const mongoClient = new MongoClient(MONGODB_URI, {
  serverSelectionTimeoutMS: 10000,
  appName: 'NoSQL-Injection-Educational-Lab'
});

let accounts;

const secureLoginSchema = z.object({
  username: z.string().trim().min(1).max(40),
  password: z.string().min(1).max(100)
}).strict();

async function seedDemoAccounts() {
  // This collection contains fake teaching accounts only.
  // demoPassword is deliberately stored in plaintext ONLY to demonstrate
  // the vulnerable query. It must never be copied into a real application.
  // passwordHash is used by the secure endpoint.
  const demoAccounts = [
    { username: 'admin', password: 'AdminLab2026!' },
    { username: 'student', password: 'StudentLab2026!' }
  ];

  await accounts.createIndex({ username: 1 }, { unique: true });

  for (const item of demoAccounts) {
    const passwordHash = await bcrypt.hash(item.password, 10);
    await accounts.updateOne(
      { username: item.username },
      {
        $setOnInsert: {
          username: item.username,
          demoPassword: item.password,
          passwordHash,
          accountType: 'DEMO_ONLY'
        }
      },
      { upsert: true }
    );
  }
}

app.get('/api/health', async (_req, res) => {
  try {
    await mongoClient.db(DB_NAME).command({ ping: 1 });
    res.json({ success: true, service: 'NoSQL Injection Lab API', database: 'connected' });
  } catch (_error) {
    res.status(503).json({ success: false, service: 'NoSQL Injection Lab API', database: 'unavailable' });
  }
});

// INTENTIONALLY VULNERABLE LAB ENDPOINT.
// It accepts JSON objects where strings are expected and inserts them directly
// into a MongoDB filter. The endpoint can query ONLY the fake lab_accounts
// collection and returns no password/hash or other private fields.
app.post('/api/lab/vulnerable-login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (username === undefined || password === undefined) {
      return res.status(400).json({ success: false, message: 'İstifadəçi adı və parol tələb olunur.' });
    }

    // Vulnerable pattern: untrusted client values are used as query values
    // without verifying that they are strings.
    const found = await accounts.findOne(
      { username, demoPassword: password },
      { projection: { _id: 0, username: 1, accountType: 1 } }
    );

    if (!found) {
      return res.status(401).json({ success: false, message: 'Giriş rədd edildi: məlumatlar uyğun gəlmir.' });
    }

    return res.json({
      success: true,
      mode: 'vulnerable',
      message: 'Giriş qəbul edildi. Laboratoriya hücumu uğurlu oldu.',
      user: found.username,
      explanation: 'MongoDB sorğusuna string əvəzinə operator obyekti daxil olduğu üçün yoxlama yan keçildi.'
    });
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Laboratoriya sorğusu icra edilə bilmədi.' });
  }
});

// PROTECTED ENDPOINT.
// Zod rejects operator objects; the account is fetched by a string username,
// and bcrypt verifies the supplied password against a stored hash.
app.post('/api/lab/secure-login', async (req, res) => {
  const parsed = secureLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: 'Sorğu rədd edildi: username və password yalnız mətn (string) ola bilər.'
    });
  }

  try {
    const { username, password } = parsed.data;
    const found = await accounts.findOne(
      { username },
      { projection: { _id: 0, username: 1, passwordHash: 1 } }
    );

    const passwordMatches = found
      ? await bcrypt.compare(password, found.passwordHash)
      : false;

    if (!passwordMatches) {
      return res.status(401).json({ success: false, message: 'Giriş rədd edildi: istifadəçi adı və ya parol yanlışdır.' });
    }

    return res.json({
      success: true,
      mode: 'secure',
      message: 'Təhlükəsiz giriş uğurludur.',
      user: found.username,
      explanation: 'Giriş məlumatları yoxlanıldı, parol bcrypt hash ilə müqayisə edildi.'
    });
  } catch (_error) {
    return res.status(500).json({ success: false, message: 'Təhlükəsiz giriş yoxlanıla bilmədi.' });
  }
});

app.use((error, _req, res, _next) => {
  if (error && error.message === 'Origin is not allowed by CORS.') {
    return res.status(403).json({ success: false, message: 'Bu saytın mənşəyinə icazə verilmir (CORS).' });
  }
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ success: false, message: 'JSON formatı yanlışdır.' });
  }
  return res.status(500).json({ success: false, message: 'Server xətası baş verdi.' });
});

async function start() {
  await mongoClient.connect();
  const db = mongoClient.db(DB_NAME);
  accounts = db.collection('lab_accounts');
  await seedDemoAccounts();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NoSQL Injection Lab API is running on port ${PORT}`);
    console.log(`MongoDB database connected: ${DB_NAME}`);
  });
}

async function shutdown() {
  try {
    await mongoClient.close();
  } finally {
    process.exit(0);
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

start().catch((error) => {
  // Do not print the connection string or credentials in logs.
  console.error('Server could not start. Check MONGODB_URI and Atlas network access.');
  console.error(error.message);
  process.exit(1);
});
