const SUPABASE_URL = 'https://ifzuazeemvxhrfjsdzdt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_pYM9YrFi2t1975q7O0lAjA_qp6jzthz';

export const MAX_PRODUCT_IMAGES = 10;

const DEFAULT_PROMO_CODES = [
  {
    id: 'default-8enwa10',
    code: '8ENWA10',
    discountPercent: 10,
    active: true,
  },
];

const sbHeaders = (extra = {}) => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
  ...extra,
});

export function parseProductImages(rawImage) {
  if (Array.isArray(rawImage)) {
    const cleaned = rawImage.map((x) => String(x || '').trim()).filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
    return cleaned.length > 0 ? cleaned : ['/images/hoodie-charcoal.jpg'];
  }
  if (typeof rawImage === 'string') {
    const trimmed = rawImage.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.map((x) => String(x || '').trim()).filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
          if (cleaned.length > 0) return cleaned;
        }
      } catch {
        // Fallback to single image string below
      }
    }
    if (trimmed) return [trimmed];
  }
  return ['/images/hoodie-charcoal.jpg'];
}

export function serializeProductImages(images, fallbackImage) {
  const list = Array.isArray(images) ? images : fallbackImage ? [fallbackImage] : [];
  const cleaned = list.map((x) => String(x || '').trim()).filter(Boolean).slice(0, MAX_PRODUCT_IMAGES);
  if (cleaned.length === 0) return '/images/hoodie-charcoal.jpg';
  if (cleaned.length === 1) return cleaned[0];
  return JSON.stringify(cleaned);
}

function normalizePromoCodes(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, idx) => {
      const code = String(item?.code || '').trim().toUpperCase();
      const discountPercent = Math.min(100, Math.max(0, Number(item?.discountPercent) || 0));
      if (!code || discountPercent <= 0) return null;
      return {
        id: item?.id || `promo-${idx}-${code}`,
        code,
        discountPercent,
        active: item?.active !== false,
      };
    })
    .filter(Boolean);
}

function parseBrandSettings(rawBrandEmail) {
  if (typeof rawBrandEmail === 'string' && rawBrandEmail.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawBrandEmail);
      const parsedShipping = Number(parsed?.shippingFee);
      const shippingFee =
        Number.isFinite(parsedShipping) && parsed?.shippingFee !== '' && parsed?.shippingFee !== null
          ? parsedShipping
          : 65;
      const promoCodes = Array.isArray(parsed?.promoCodes)
        ? normalizePromoCodes(parsed.promoCodes)
        : DEFAULT_PROMO_CODES;
      return { shippingFee, promoCodes };
    } catch {
      // Fallback to legacy numeric value
    }
  }
  const parsedShipping = Number(rawBrandEmail);
  const shippingFee = Number.isFinite(parsedShipping) && rawBrandEmail !== '' ? parsedShipping : 65;
  return { shippingFee, promoCodes: DEFAULT_PROMO_CODES };
}

function serializeBrandSettings(shippingFee, promoCodes) {
  return JSON.stringify({
    shippingFee: String(shippingFee ?? '65').trim(),
    promoCodes: normalizePromoCodes(promoCodes),
  });
}

export function normalizeProductColors(colors) {
  if (!Array.isArray(colors)) return [];
  const seen = new Set();
  return colors
    .map((c) => {
      if (!c) return null;
      const hex = String(c.hex || c.color || '').trim().toLowerCase();
      const nameAr = String(c.nameAr || c.name || '').trim();
      const nameEn = String(c.nameEn || c.nameAr || c.name || '').trim();
      if (!hex && !nameAr && !nameEn) return null;
      const validHex = /^#[0-9a-f]{3,8}$/i.test(hex) ? hex : '#1f2021';
      const dedupeKey = `${validHex}__${nameAr.toLowerCase()}__${nameEn.toLowerCase()}`;
      if (seen.has(dedupeKey)) return null;
      seen.add(dedupeKey);
      return {
        hex: validHex,
        nameAr: nameAr || nameEn || validHex,
        nameEn: nameEn || nameAr || validHex,
      };
    })
    .filter(Boolean);
}

export function parseProductMeta(rawGsm) {
  const defaultGsm = '480 GSM Heavyweight Egyptian Cotton';
  if (typeof rawGsm === 'string' && rawGsm.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawGsm);
      return {
        gsm: parsed?.gsm || defaultGsm,
        colors: normalizeProductColors(parsed?.colors),
      };
    } catch {
      // Fallback to plain gsm string
    }
  }
  return {
    gsm: rawGsm || defaultGsm,
    colors: [],
  };
}

export function serializeProductMeta(gsm, colors) {
  const cleanGsm = gsm || '480 GSM Heavyweight Egyptian Cotton';
  const normalizedColors = normalizeProductColors(colors);
  if (normalizedColors.length === 0) return cleanGsm;
  return JSON.stringify({
    gsm: cleanGsm,
    colors: normalizedColors,
  });
}

function mapProductFromDb(row) {
  const sizes = Array.isArray(row.sizes) ? row.sizes : ['S', 'M', 'L', 'XL'];
  const images = parseProductImages(row.image);
  const { gsm, colors } = parseProductMeta(row.gsm);
  return {
    id: row.id,
    titleAr: row.title_ar,
    titleEn: row.title_en || row.title_ar,
    price: Number(row.price) || 0,
    image: images[0],
    images,
    sizes,
    colors,
    soldOut: sizes.length === 0,
    gsm,
    gsmAr: row.gsm_ar || 'قطن مصري ثقيل 480 جرام',
    descAr: row.desc_ar || '',
    descEn: row.desc_en || '',
  };
}

function mapOrderFromDb(row) {
  return {
    id: row.id,
    orderRef: row.order_ref,
    status: row.status || 'pending',
    customer: row.customer || {},
    items: Array.isArray(row.items) ? row.items : [],
    promoApplied: Boolean(row.promo_applied),
    subtotal: Number(row.subtotal) || 0,
    discount: Number(row.discount) || 0,
    shippingFee: Number(row.shipping_fee) || 0,
    total: Number(row.total) || 0,
    createdAt: row.created_at,
  };
}

export async function fetchProducts() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?select=*&order=created_at.desc`, {
    headers: sbHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load products');
  const rows = await res.json();
  return rows.map(mapProductFromDb);
}

export async function fetchPublicSettings() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1&select=whatsapp_number,vodafone_cash_number,brand_email`, {
    headers: sbHeaders(),
  });
  if (!res.ok) {
    return {
      whatsappNumber: '201000000000',
      vodafoneCashNumber: '01000000000',
      shippingFee: 65,
      promoCodes: DEFAULT_PROMO_CODES,
      siteConfig: {},
    };
  }
  const rows = await res.json();
  const row = rows[0] || {};
  const { shippingFee, promoCodes } = parseBrandSettings(row.brand_email);
  return {
    whatsappNumber: row.whatsapp_number || '201000000000',
    vodafoneCashNumber: row.vodafone_cash_number || '01000000000',
    shippingFee,
    promoCodes,
    siteConfig: {},
  };
}

export async function createOrder(payload) {
  const orderRef = `8NW-${Math.floor(100000 + Math.random() * 900000)}`;
  const row = {
    order_ref: orderRef,
    status: 'pending',
    customer: payload.customer,
    items: (payload.items || []).map((i) => ({
      id: i.id,
      titleAr: i.titleAr,
      titleEn: i.titleEn,
      size: i.size,
      ...(i.colorAr ? { colorAr: i.colorAr } : {}),
      ...(i.colorEn ? { colorEn: i.colorEn } : {}),
      ...(i.colorHex ? { colorHex: i.colorHex } : {}),
      qty: Number(i.qty) || 1,
      price: Number(i.price) || 0,
    })),
    promo_applied: Boolean(payload.promoApplied),
    subtotal: Number(payload.subtotal) || 0,
    discount: Number(payload.discount) || 0,
    shipping_fee: Number(payload.shippingFee) || 0,
    total: Number(payload.total) || 0,
  };

  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders`, {
    method: 'POST',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error('Failed to create order');
  const rows = await res.json();
  const created = mapOrderFromDb(rows[0] || { ...row, created_at: new Date().toISOString() });

  // Optional Google Sheet webhook
  try {
    const setRes = await fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1&select=google_sheet_webhook`, {
      headers: sbHeaders(),
    });
    if (setRes.ok) {
      const setRows = await setRes.json();
      const webhook = setRows[0]?.google_sheet_webhook;
      if (webhook && /^https:\/\/script\.google\.com\//i.test(webhook)) {
        void fetch(webhook, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(created),
        });
      }
    }
  } catch {
    // Non-blocking
  }

  return created;
}

export async function adminLogin(password) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1&select=admin_password`, {
    headers: sbHeaders(),
  });
  if (!res.ok) throw new Error('Login check failed');
  const rows = await res.json();
  const expected = rows[0]?.admin_password || '8enwa2026';
  if (String(password) !== String(expected)) {
    return null;
  }
  return 'sb-admin-ok';
}

export async function fetchAdminOverview() {
  const [prodRes, ordRes, setRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/products?select=*&order=created_at.desc`, { headers: sbHeaders() }),
    fetch(`${SUPABASE_URL}/rest/v1/orders?select=*&order=created_at.desc`, { headers: sbHeaders() }),
    fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1&select=whatsapp_number,vodafone_cash_number,google_sheet_webhook,brand_email`, { headers: sbHeaders() }),
  ]);

  const prodRows = prodRes.ok ? await prodRes.json() : [];
  const ordRows = ordRes.ok ? await ordRes.json() : [];
  const setRows = setRes.ok ? await setRes.json() : [];
  const s = setRows[0] || {};

  const { shippingFee, promoCodes } = parseBrandSettings(s.brand_email);
  return {
    products: prodRows.map(mapProductFromDb),
    orders: ordRows.map(mapOrderFromDb),
    settings: {
      whatsappNumber: s.whatsapp_number || '201000000000',
      vodafoneCashNumber: s.vodafone_cash_number || '01000000000',
      googleSheetWebhook: s.google_sheet_webhook || '',
      shippingFee: String(shippingFee),
      promoCodes,
    },
  };
}

export async function saveProduct(product, isEdit) {
  const row = {
    id: product.id || `prod-${Date.now()}`,
    title_ar: product.titleAr,
    title_en: product.titleEn || product.titleAr,
    price: Number(product.price) || 0,
    image: serializeProductImages(product.images, product.image),
    sizes: product.sizes || ['S', 'M', 'L', 'XL'],
    gsm: serializeProductMeta(product.gsm, product.colors),
    gsm_ar: product.gsmAr || 'قطن مصري ثقيل 480 جرام',
    desc_ar: product.descAr || '',
    desc_en: product.descEn || '',
  };

  if (isEdit) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${encodeURIComponent(row.id)}`, {
      method: 'PATCH',
      headers: sbHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify(row),
    });
    if (!res.ok) throw new Error('Update failed');
    return true;
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/products`, {
    method: 'POST',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error('Create failed');
  return true;
}

export async function deleteProduct(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: sbHeaders(),
  });
  if (!res.ok) throw new Error('Delete failed');
  return true;
}

export async function updateOrderStatus(orderId, status) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('Order update failed');
  return true;
}

export async function deleteOrder(orderId) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    headers: sbHeaders(),
  });
  if (!res.ok) throw new Error('Order delete failed');
  return true;
}

export async function saveAdminSettings(settings) {
  const body = {
    whatsapp_number: String(settings.whatsappNumber || '').replace(/[^\d]/g, ''),
    vodafone_cash_number: String(settings.vodafoneCashNumber || '').trim(),
    google_sheet_webhook: String(settings.googleSheetWebhook || '').trim(),
    brand_email: serializeBrandSettings(settings.shippingFee, settings.promoCodes),
  };
  if (settings.newPassword && String(settings.newPassword).trim().length >= 4) {
    body.admin_password = String(settings.newPassword).trim();
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1`, {
    method: 'PATCH',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error('Settings update failed');
  return true;
}

export async function savePromoCodes(promoCodes, shippingFee) {
  let effectiveShipping = shippingFee;
  if (effectiveShipping === undefined || effectiveShipping === null || effectiveShipping === '') {
    const current = await fetchPublicSettings();
    effectiveShipping = current.shippingFee;
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/settings?id=eq.1`, {
    method: 'PATCH',
    headers: sbHeaders({ Prefer: 'return=representation' }),
    body: JSON.stringify({
      brand_email: serializeBrandSettings(effectiveShipping, promoCodes),
    }),
  });
  if (!res.ok) throw new Error('Promo codes update failed');
  return true;
}

export function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
