const SUPABASE_URL = 'https://ifzuazeemvxhrfjsdzdt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_pYM9YrFi2t1975q7O0lAjA_qp6jzthz';

const sbHeaders = (extra = {}) => ({
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
  ...extra,
});

function mapProductFromDb(row) {
  const sizes = Array.isArray(row.sizes) ? row.sizes : ['S', 'M', 'L', 'XL'];
  return {
    id: row.id,
    titleAr: row.title_ar,
    titleEn: row.title_en || row.title_ar,
    price: Number(row.price) || 0,
    image: row.image || '/images/hoodie-charcoal.jpg',
    sizes,
    soldOut: sizes.length === 0,
    gsm: row.gsm || '480 GSM Heavyweight Egyptian Cotton',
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
  if (!res.ok) return { whatsappNumber: '201000000000', vodafoneCashNumber: '01000000000', shippingFee: 65, siteConfig: {} };
  const rows = await res.json();
  const row = rows[0] || {};
  const parsedShipping = Number(row.brand_email);
  return {
    whatsappNumber: row.whatsapp_number || '201000000000',
    vodafoneCashNumber: row.vodafone_cash_number || '01000000000',
    shippingFee: Number.isFinite(parsedShipping) && row.brand_email !== '' ? parsedShipping : 65,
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

  const parsedShipping = Number(s.brand_email);
  return {
    products: prodRows.map(mapProductFromDb),
    orders: ordRows.map(mapOrderFromDb),
    settings: {
      whatsappNumber: s.whatsapp_number || '201000000000',
      vodafoneCashNumber: s.vodafone_cash_number || '01000000000',
      googleSheetWebhook: s.google_sheet_webhook || '',
      shippingFee: Number.isFinite(parsedShipping) && s.brand_email !== '' ? String(parsedShipping) : '65',
    },
  };
}

export async function saveProduct(product, isEdit) {
  const row = {
    id: product.id || `prod-${Date.now()}`,
    title_ar: product.titleAr,
    title_en: product.titleEn || product.titleAr,
    price: Number(product.price) || 0,
    image: product.image || '/images/hoodie-charcoal.jpg',
    sizes: product.sizes || ['S', 'M', 'L', 'XL'],
    gsm: product.gsm || '480 GSM Heavyweight Egyptian Cotton',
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
    brand_email: String(settings.shippingFee ?? '65').trim(),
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

export function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
