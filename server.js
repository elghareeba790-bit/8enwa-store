import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 5173;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'store.json');
const DIST_DIR = path.join(__dirname, 'dist');

const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '8enwa2026';
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

export const DEFAULT_SITE_CONFIG = {
  brandNameEn: '8ENWA',
  brandNameAr: 'غنوة',
  defaultLang: 'ar',
  bgColor: '#ffffff',
  textColor: '#1f2021',
  accentColor: '#0e0f10',
  heroBgColor: '#161616',
  showSearch: true,
  showCart: true,
  showLangToggle: true,
  navHomeAr: 'الرئيسية',
  navHomeEn: 'Home',
  navShopAr: 'المتجر',
  navShopEn: 'Shop',
  navStoryAr: 'حكايتنا',
  navStoryEn: 'Our Story',
  navContactAr: 'تواصل معنا',
  navContactEn: 'Contact',
  showHero: true,
  showHeroImage: false,
  heroImage: '',
  heroKickerAr: '8ENWA — صنع مصري',
  heroKickerEn: '8ENWA — MADE IN EGYPT',
  heroTitleAr: 'ملابس بتصميم عصري وروح فنية',
  heroTitleEn: 'Modern Clothing With Artistic Soul',
  heroBtnShopAr: 'المتجر',
  heroBtnShopEn: 'Shop',
  heroBtnStoryAr: 'حكايتنا',
  heroBtnStoryEn: 'Our Story',
  showStory: true,
  storyTitleAr: 'حكايتنا',
  storyTitleEn: 'OUR STORY',
  storyTextAr: 'احنا بنحول الفن الهادف و الجميل لملابس تناسب العصر الحديث',
  storyTextEn: 'We turn meaningful, beautiful art into clothing made for the modern era.',
  storySubAr: 'صنع مصري',
  storySubEn: 'Made in Egypt',
  showCatalog: true,
  emptyCatalogAr: 'لا توجد منتجات مضافة حالياً.',
  emptyCatalogEn: 'No products added yet.',
  showFooter: true,
  footerAboutAr: 'احنا بنحول الفن الهادف و الجميل لملابس تناسب العصر الحديث — صنع مصري.',
  footerAboutEn: 'Turning meaningful, beautiful art into clothing made for the modern era — Made in Egypt.',
  footerRightsAr: '© 2026 8enwa (غنوة) — صنع مصري.',
  footerRightsEn: '© 2026 8enwa (غنوة) — Made in Egypt.',
  contactBodyAr: 'للطلبات والاستفسارات تواصل معنا عبر واتساب أو البريد الإلكتروني: hello@8enwa.eg',
  contactBodyEn: 'For orders and inquiries, contact us on WhatsApp or email: hello@8enwa.eg',
};

const DEFAULT_DB = {
  products: [],
  orders: [],
  settings: {
    whatsappNumber: '201000000000',
    vodafoneCashNumber: '01000000000',
    googleSheetWebhook: '',
    brandEmail: 'hello@8enwa.eg',
    adminPassword: DEFAULT_ADMIN_PASSWORD,
  },
  siteConfig: DEFAULT_SITE_CONFIG,
};

function ensureStorage() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(DEFAULT_DB, null, 2), 'utf8');
  }
}

function readDb() {
  ensureStorage();
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      products: Array.isArray(parsed.products) ? parsed.products : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      settings: { ...DEFAULT_DB.settings, ...(parsed.settings || {}) },
      siteConfig: { ...DEFAULT_SITE_CONFIG, ...(parsed.siteConfig || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

function writeDb(data) {
  ensureStorage();
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return false;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return Boolean(payload.admin && payload.exp > Date.now());
  } catch {
    return false;
  }
}

function isAdminAuthorized(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return verifyToken(token);
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJsonBody(req, maxBytes) {
  const raw = await readBody(req, maxBytes);
  if (!raw) return {};
  return JSON.parse(raw);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serveFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime });
    res.end(content);
  });
}

async function forwardToGoogleSheet(webhookUrl, order) {
  if (!webhookUrl || !/^https:\/\/script\.google\.com\//i.test(webhookUrl)) return;
  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
  } catch {
    // Non-blocking webhook call
  }
}

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

ensureStorage();

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = reqUrl.pathname;

  try {
    if (pathname === '/api/products' && req.method === 'GET') {
      const db = readDb();
      return sendJson(res, 200, { products: db.products });
    }

    if (pathname === '/api/public-settings' && req.method === 'GET') {
      const db = readDb();
      return sendJson(res, 200, {
        whatsappNumber: db.settings.whatsappNumber,
        vodafoneCashNumber: db.settings.vodafoneCashNumber || db.settings.instapayHandle || '',
        brandEmail: db.settings.brandEmail,
        siteConfig: db.siteConfig,
      });
    }

    if (pathname === '/api/orders' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const { customer, items, promoApplied, shippingFee, subtotal, discount, total } = body;

      if (!customer?.name || !customer?.phone || !customer?.address || !Array.isArray(items) || items.length === 0) {
        return sendJson(res, 400, { error: 'Missing required order fields.' });
      }

      const db = readDb();
      const orderRef = `8NW-${Math.floor(100000 + Math.random() * 900000)}`;
      const newOrder = {
        id: crypto.randomUUID(),
        orderRef,
        createdAt: new Date().toISOString(),
        status: 'pending',
        customer: {
          name: String(customer.name).trim(),
          phone: String(customer.phone).trim(),
          governorate: String(customer.governorate || 'cairo'),
          governorateName: String(customer.governorateName || customer.governorate || 'Cairo'),
          address: String(customer.address).trim(),
          payment: String(customer.payment || 'cod'),
        },
        items: items.map((i) => ({
          id: i.id,
          titleAr: i.titleAr,
          titleEn: i.titleEn,
          size: i.size,
          qty: Number(i.qty) || 1,
          price: Number(i.price) || 0,
        })),
        promoApplied: Boolean(promoApplied),
        subtotal: Number(subtotal) || 0,
        discount: Number(discount) || 0,
        shippingFee: Number(shippingFee) || 0,
        total: Number(total) || 0,
      };

      db.orders.unshift(newOrder);
      writeDb(db);

      void forwardToGoogleSheet(db.settings.googleSheetWebhook, newOrder);

      return sendJson(res, 201, { order: newOrder });
    }

    if (pathname === '/api/admin/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const db = readDb();
      const expected = String(db.settings.adminPassword || DEFAULT_ADMIN_PASSWORD);
      const supplied = String(body.password || '');

      const expBuf = Buffer.from(expected);
      const supBuf = Buffer.from(supplied);
      const valid = expBuf.length === supBuf.length && crypto.timingSafeEqual(expBuf, supBuf);

      if (!valid) {
        return sendJson(res, 401, { error: 'Invalid password.' });
      }

      const token = signToken({ admin: true, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
      return sendJson(res, 200, { token });
    }

    if (pathname.startsWith('/api/admin/')) {
      if (!isAdminAuthorized(req)) {
        return sendJson(res, 401, { error: 'Unauthorized.' });
      }

      if (pathname === '/api/admin/overview' && req.method === 'GET') {
        const db = readDb();
        return sendJson(res, 200, {
          products: db.products,
          orders: db.orders,
          siteConfig: db.siteConfig,
          settings: {
            whatsappNumber: db.settings.whatsappNumber,
            vodafoneCashNumber: db.settings.vodafoneCashNumber || '',
            googleSheetWebhook: db.settings.googleSheetWebhook,
            brandEmail: db.settings.brandEmail,
          },
        });
      }

      if (pathname === '/api/admin/site-config' && req.method === 'PUT') {
        const body = await readJsonBody(req);
        const db = readDb();
        db.siteConfig = { ...DEFAULT_SITE_CONFIG, ...db.siteConfig, ...body };
        writeDb(db);
        return sendJson(res, 200, { siteConfig: db.siteConfig });
      }

      if (pathname === '/api/admin/upload' && req.method === 'POST') {
        const body = await readJsonBody(req, 8 * 1024 * 1024);
        const { filename, dataUrl } = body;
        const match =
          typeof dataUrl === 'string' &&
          dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return sendJson(res, 400, { error: 'Unsupported image format. Use PNG, JPG, or WEBP.' });
        }
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const safeBase =
          String(filename || 'image')
            .replace(/\.[^.]+$/, '')
            .replace(/[^a-zA-Z0-9_-]/g, '-')
            .slice(0, 32) || 'image';
        const outName = `${Date.now()}-${safeBase}.${ext}`;
        const buffer = Buffer.from(match[2], 'base64');
        fs.writeFileSync(path.join(UPLOADS_DIR, outName), buffer);
        return sendJson(res, 201, { url: `/uploads/${outName}` });
      }

      if (pathname === '/api/admin/products' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const db = readDb();
        const product = {
          id: body.id || `prod-${Date.now()}`,
          titleEn: String(body.titleEn || body.titleAr || '8enwa Item').trim(),
          titleAr: String(body.titleAr || body.titleEn || 'منتج غنوة').trim(),
          price: Number(body.price) || 0,
          image: body.image || '/images/hoodie-charcoal.jpg',
          sizes: Array.isArray(body.sizes) && body.sizes.length > 0 ? body.sizes : ['S', 'M', 'L', 'XL'],
          gsm: String(body.gsm || '480 GSM Heavyweight Egyptian Cotton').trim(),
          gsmAr: String(body.gsmAr || 'قطن مصري ثقيل 480 جرام').trim(),
          descEn: String(body.descEn || body.descAr || '').trim(),
          descAr: String(body.descAr || body.descEn || '').trim(),
        };
        db.products.unshift(product);
        writeDb(db);
        return sendJson(res, 201, { product });
      }

      if (pathname.startsWith('/api/admin/products/') && req.method === 'PUT') {
        const id = decodeURIComponent(pathname.replace('/api/admin/products/', ''));
        const body = await readJsonBody(req);
        const db = readDb();
        const idx = db.products.findIndex((p) => p.id === id);
        if (idx === -1) return sendJson(res, 404, { error: 'Product not found.' });
        db.products[idx] = { ...db.products[idx], ...body, id };
        writeDb(db);
        return sendJson(res, 200, { product: db.products[idx] });
      }

      if (pathname.startsWith('/api/admin/products/') && req.method === 'DELETE') {
        const id = decodeURIComponent(pathname.replace('/api/admin/products/', ''));
        const db = readDb();
        db.products = db.products.filter((p) => p.id !== id);
        writeDb(db);
        return sendJson(res, 200, { ok: true });
      }

      if (pathname.startsWith('/api/admin/orders/') && req.method === 'PATCH') {
        const id = decodeURIComponent(pathname.replace('/api/admin/orders/', ''));
        const body = await readJsonBody(req);
        const db = readDb();
        const order = db.orders.find((o) => o.id === id);
        if (!order) return sendJson(res, 404, { error: 'Order not found.' });
        order.status = String(body.status || order.status);
        writeDb(db);
        return sendJson(res, 200, { order });
      }

      if (pathname === '/api/admin/settings' && req.method === 'PUT') {
        const body = await readJsonBody(req);
        const db = readDb();
        db.settings = {
          ...db.settings,
          whatsappNumber: String(body.whatsappNumber ?? db.settings.whatsappNumber).replace(/[^\d]/g, ''),
          vodafoneCashNumber: String(body.vodafoneCashNumber ?? db.settings.vodafoneCashNumber ?? '').trim(),
          googleSheetWebhook: String(body.googleSheetWebhook ?? db.settings.googleSheetWebhook).trim(),
          brandEmail: String(body.brandEmail ?? db.settings.brandEmail).trim(),
          ...(body.newPassword && String(body.newPassword).trim().length >= 4
            ? { adminPassword: String(body.newPassword).trim() }
            : {}),
        };
        writeDb(db);
        return sendJson(res, 200, {
          settings: {
            whatsappNumber: db.settings.whatsappNumber,
            vodafoneCashNumber: db.settings.vodafoneCashNumber,
            googleSheetWebhook: db.settings.googleSheetWebhook,
            brandEmail: db.settings.brandEmail,
          },
        });
      }

      return sendJson(res, 404, { error: 'Endpoint not found.' });
    }

    if (pathname.startsWith('/uploads/')) {
      const fileName = path.basename(pathname);
      const target = path.join(UPLOADS_DIR, fileName);
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
        return serveFile(res, target);
      }
      res.writeHead(404);
      return res.end('Not Found');
    }

    if (fs.existsSync(DIST_DIR)) {
      const safeRel = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      return serveFile(res, filePath);
    }

    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('8enwa API server running. Run "npm run build" to serve frontend.');
  } catch (err) {
    if (err?.message === 'PAYLOAD_TOO_LARGE') {
      return sendJson(res, 413, { error: 'Uploaded file is too large.' });
    }
    return sendJson(res, 500, { error: 'Server error.' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLocalLanIp();
  console.log(`8enwa store server listening on http://localhost:${PORT}`);
  if (lanIp) {
    console.log(`LAN URL (same Wi-Fi): http://${lanIp}:${PORT}`);
  }
});
