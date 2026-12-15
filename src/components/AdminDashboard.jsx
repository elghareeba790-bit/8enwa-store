import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Power,
  Settings,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

import {
  MAX_PRODUCT_IMAGES,
  adminLogin,
  compressImageToDataUrl,
  deleteOrder,
  deleteProduct,
  fetchAdminOverview,
  saveAdminSettings,
  saveProduct,
  savePromoCodes,
  updateOrderStatus,
} from '../lib/storeApi';

const ALL_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

const PRESET_COLORS = [
  { hex: '#141414', nameAr: 'أسود', nameEn: 'Black' },
  { hex: '#2f3133', nameAr: 'فحمي', nameEn: 'Charcoal' },
  { hex: '#ffffff', nameAr: 'أبيض', nameEn: 'White' },
  { hex: '#f2efe9', nameAr: 'كريمي', nameEn: 'Cream' },
  { hex: '#d6c7b2', nameAr: 'بيج', nameEn: 'Beige' },
  { hex: '#9a9b9e', nameAr: 'رمادي', nameEn: 'Grey' },
  { hex: '#1b263b', nameAr: 'كحلي', nameEn: 'Navy' },
  { hex: '#4a5842', nameAr: 'زيتي', nameEn: 'Olive' },
  { hex: '#6b1d24', nameAr: 'عنابي', nameEn: 'Burgundy' },
  { hex: '#4e3629', nameAr: 'بني', nameEn: 'Brown' },
  { hex: '#89b0d8', nameAr: 'أزرق فاتح', nameEn: 'Baby Blue' },
  { hex: '#d4a5a5', nameAr: 'بينك', nameEn: 'Dusty Pink' },
];

const EMPTY_FORM = {
  id: null,
  titleAr: '',
  titleEn: '',
  price: '',
  gsmAr: 'قطن مصري ثقيل 480 جرام',
  gsm: '480 GSM Heavyweight Egyptian Cotton',
  descAr: '',
  descEn: '',
  sizes: ['S', 'M', 'L', 'XL'],
  colors: [],
  customColorHex: '#1f2021',
  customColorName: '',
  soldOut: false,
  images: [],
  imageUrlInput: '',
};

const EMPTY_PROMO_FORM = {
  id: null,
  code: '',
  discountPercent: '10',
  active: true,
};

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Order Ref", "Date", "Customer", "Phone", "Governorate", "Address", "Payment", "Items", "Total EGP"]);
  }
  var data = JSON.parse(e.postData.contents);
  var itemsText = (data.items || []).map(function(i) {
    return (i.titleAr || i.titleEn) + " (" + i.size + " x" + i.qty + ")";
  }).join(" | ");
  sheet.appendRow([
    data.orderRef,
    data.createdAt,
    data.customer.name,
    data.customer.phone,
    data.customer.governorateName,
    data.customer.address,
    data.customer.payment,
    itemsText,
    data.total
  ]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}`;

export default function AdminDashboard({ lang, setLang, onBackToStore, onProductsChanged }) {
  const isAr = lang === 'ar';
  const [token, setToken] = useState(() => sessionStorage.getItem('8enwa_admin_token') || '');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loading, setLoading] = useState(false);

  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState({
    whatsappNumber: '',
    vodafoneCashNumber: '',
    shippingFee: '65',
    googleSheetWebhook: '',
    promoCodes: [],
    newPassword: '',
  });

  const [form, setForm] = useState(EMPTY_FORM);
  const [promoForm, setPromoForm] = useState(EMPTY_PROMO_FORM);
  const [savingPromo, setSavingPromo] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [showScriptHelp, setShowScriptHelp] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const showToast = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 3000);
  };

  const fetchOverview = async (activeToken = token) => {
    if (!activeToken) return;
    setLoading(true);
    try {
      const data = await fetchAdminOverview();
      setProducts(data.products || []);
      setOrders(data.orders || []);
      setSettings((prev) => ({ ...prev, ...(data.settings || {}), newPassword: '' }));
    } catch {
      showToast(isAr ? 'تعذر الاتصال بقاعدة البيانات.' : 'Could not reach database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) fetchOverview(token);
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const tok = await adminLogin(password);
      if (!tok) {
        setLoginError(isAr ? 'كلمة المرور غير صحيحة' : 'Incorrect password');
        return;
      }
      sessionStorage.setItem('8enwa_admin_token', tok);
      setToken(tok);
      setPassword('');
    } catch {
      setLoginError(isAr ? 'تعذر التحقق من كلمة المرور' : 'Could not verify password');
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('8enwa_admin_token');
    setToken('');
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - form.images.length;
    if (remainingSlots <= 0) {
      showToast(isAr ? `الحد الأقصى ${MAX_PRODUCT_IMAGES} صور للمنتج الواحد` : `Maximum ${MAX_PRODUCT_IMAGES} images per product`);
      return;
    }

    const selectedFiles = files.slice(0, remainingSlots);
    const truncated = files.length > remainingSlots;

    setUploading(true);
    try {
      const compressedList = [];
      for (const file of selectedFiles) {
        const dataUrl = await compressImageToDataUrl(file);
        compressedList.push(dataUrl);
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...compressedList].slice(0, MAX_PRODUCT_IMAGES),
      }));
      if (truncated) {
        showToast(
          isAr
            ? `تم رفع ${compressedList.length} صور (الحد الأقصى ${MAX_PRODUCT_IMAGES} صور)`
            : `Uploaded ${compressedList.length} images (max ${MAX_PRODUCT_IMAGES})`
        );
      } else {
        showToast(
          isAr
            ? `تم تجهيز ${compressedList.length} ${compressedList.length === 1 ? 'صورة' : 'صور'} بنجاح`
            : `${compressedList.length} image(s) ready`
        );
      }
    } catch {
      showToast(isAr ? 'حدث خطأ أثناء قراءة الصورة' : 'Image error');
    } finally {
      setUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    const url = form.imageUrlInput.trim();
    if (!url) return;
    if (form.images.length >= MAX_PRODUCT_IMAGES) {
      showToast(isAr ? `الحد الأقصى ${MAX_PRODUCT_IMAGES} صور للمنتج الواحد` : `Maximum ${MAX_PRODUCT_IMAGES} images per product`);
      return;
    }
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, url].slice(0, MAX_PRODUCT_IMAGES),
      imageUrlInput: '',
    }));
  };

  const handleRemoveImage = (index) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const handleSetMainImage = (index) => {
    if (index === 0) return;
    setForm((prev) => {
      const next = [...prev.images];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return { ...prev, images: next };
    });
  };

  const toggleSize = (s) => {
    setForm((prev) => {
      const exists = prev.sizes.includes(s);
      const next = exists ? prev.sizes.filter((x) => x !== s) : [...prev.sizes, s];
      return { ...prev, sizes: next.length > 0 ? next : prev.sizes };
    });
  };

  const togglePresetColor = (preset) => {
    setForm((prev) => {
      const exists = prev.colors.some((c) => c.hex.toLowerCase() === preset.hex.toLowerCase());
      const next = exists
        ? prev.colors.filter((c) => c.hex.toLowerCase() !== preset.hex.toLowerCase())
        : [...prev.colors, preset];
      return { ...prev, colors: next };
    });
  };

  const handleAddCustomColor = () => {
    const hex = String(form.customColorHex || '#1f2021').trim().toLowerCase();
    const typedName = form.customColorName.trim();
    const nameAr = typedName || (isAr ? 'لون مخصص' : 'Custom Color');
    const nameEn = typedName || 'Custom Color';

    setForm((prev) => {
      const exists = prev.colors.some(
        (c) => c.hex.toLowerCase() === hex && c.nameAr.toLowerCase() === nameAr.toLowerCase()
      );
      if (exists) return { ...prev, customColorName: '' };
      return {
        ...prev,
        colors: [...prev.colors, { hex, nameAr, nameEn }],
        customColorName: '',
      };
    });
  };

  const handleRemoveColor = (index) => {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.filter((_, i) => i !== index),
    }));
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const extraUrl = form.imageUrlInput.trim();
    const collectedImages =
      extraUrl && form.images.length < MAX_PRODUCT_IMAGES
        ? [...form.images, extraUrl]
        : form.images;
    const finalImages =
      collectedImages.length > 0 ? collectedImages.slice(0, MAX_PRODUCT_IMAGES) : ['/images/hoodie-charcoal.jpg'];

    const payload = {
      titleAr: form.titleAr.trim(),
      titleEn: form.titleEn.trim() || form.titleAr.trim(),
      price: Number(form.price) || 0,
      gsmAr: form.gsmAr.trim(),
      gsm: form.gsm.trim(),
      descAr: form.descAr.trim(),
      descEn: form.descEn.trim() || form.descAr.trim(),
      image: finalImages[0],
      images: finalImages,
      sizes: form.soldOut ? [] : form.sizes,
      colors: form.colors,
    };

    const isEdit = Boolean(form.id);
    try {
      await saveProduct({ ...payload, id: form.id }, isEdit);
      setForm(EMPTY_FORM);
      await fetchOverview(token);
      onProductsChanged();
      showToast(isEdit ? (isAr ? 'تم تحديث المنتج' : 'Product updated') : isAr ? 'تم إضافة المنتج' : 'Product added');
    } catch {
      showToast(isAr ? 'تعذر حفظ المنتج، حاول مرة أخرى.' : 'Could not save product.');
    }
  };

  const handleEditProduct = (prod) => {
    const existingImages =
      Array.isArray(prod.images) && prod.images.length > 0
        ? prod.images.slice(0, MAX_PRODUCT_IMAGES)
        : prod.image
          ? [prod.image]
          : [];
    setForm({
      id: prod.id,
      titleAr: prod.titleAr || '',
      titleEn: prod.titleEn || '',
      price: String(prod.price ?? ''),
      gsmAr: prod.gsmAr || '',
      gsm: prod.gsm || '',
      descAr: prod.descAr || '',
      descEn: prod.descEn || '',
      sizes: prod.sizes && prod.sizes.length > 0 ? prod.sizes : ['S', 'M', 'L', 'XL'],
      colors: Array.isArray(prod.colors) ? prod.colors : [],
      customColorHex: '#1f2021',
      customColorName: '',
      soldOut: Boolean(prod.soldOut) || (Array.isArray(prod.sizes) && prod.sizes.length === 0),
      images: existingImages,
      imageUrlInput: '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (id) => {
    try {
      await deleteProduct(id);
      await fetchOverview(token);
      onProductsChanged();
      showToast(isAr ? 'تم حذف المنتج' : 'Product deleted');
    } catch {
      showToast(isAr ? 'تعذر حذف المنتج' : 'Could not delete product');
    }
  };

  const handleOrderStatus = async (orderId, nextStatus) => {
    try {
      await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
      showToast(isAr ? 'تم تحديث حالة الأوردر' : 'Order status updated');
    } catch {
      showToast(isAr ? 'تعذر تحديث حالة الأوردر' : 'Could not update order');
    }
  };

  const handleDeleteOrder = async (orderId) => {
    try {
      await deleteOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      showToast(isAr ? 'تم مسح الأوردر نهائياً' : 'Order deleted permanently');
    } catch {
      showToast(isAr ? 'تعذر مسح الأوردر' : 'Could not delete order');
    }
  };

  const persistPromoList = async (nextList, toastMsg) => {
    setSavingPromo(true);
    try {
      await savePromoCodes(nextList, settings.shippingFee);
      setSettings((prev) => ({ ...prev, promoCodes: nextList }));
      onProductsChanged();
      showToast(toastMsg);
    } catch {
      showToast(isAr ? 'تعذر حفظ أكواد الخصم' : 'Could not save promo codes');
    } finally {
      setSavingPromo(false);
    }
  };

  const handleSavePromo = async (e) => {
    e.preventDefault();
    const cleanCode = promoForm.code.trim().toUpperCase().replace(/\s+/g, '');
    const pct = Number(promoForm.discountPercent);
    if (!cleanCode) {
      showToast(isAr ? 'اكتب كود الخصم أولاً' : 'Enter a promo code');
      return;
    }
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
      showToast(isAr ? 'نسبة الخصم يجب أن تكون بين 1% و 100%' : 'Discount must be between 1% and 100%');
      return;
    }

    const currentList = settings.promoCodes || [];
    const duplicate = currentList.find(
      (p) => p.code.toUpperCase() === cleanCode && p.id !== promoForm.id
    );
    if (duplicate) {
      showToast(isAr ? 'هذا الكود موجود بالفعل' : 'This promo code already exists');
      return;
    }

    const isEdit = Boolean(promoForm.id);
    const nextList = isEdit
      ? currentList.map((p) =>
          p.id === promoForm.id
            ? { ...p, code: cleanCode, discountPercent: pct, active: Boolean(promoForm.active) }
            : p
        )
      : [
          {
            id: `promo-${Date.now()}`,
            code: cleanCode,
            discountPercent: pct,
            active: Boolean(promoForm.active),
          },
          ...currentList,
        ];

    await persistPromoList(
      nextList,
      isEdit ? (isAr ? 'تم تحديث كود الخصم' : 'Promo code updated') : isAr ? 'تم إضافة كود الخصم' : 'Promo code added'
    );
    setPromoForm(EMPTY_PROMO_FORM);
  };

  const handleTogglePromoActive = async (promoId) => {
    const currentList = settings.promoCodes || [];
    const target = currentList.find((p) => p.id === promoId);
    if (!target) return;
    const nextActive = target.active === false;
    const nextList = currentList.map((p) => (p.id === promoId ? { ...p, active: nextActive } : p));
    await persistPromoList(
      nextList,
      nextActive ? (isAr ? 'تم تفعيل الكود' : 'Promo code activated') : isAr ? 'تم إيقاف الكود' : 'Promo code paused'
    );
  };

  const handleDeletePromo = async (promoId) => {
    const nextList = (settings.promoCodes || []).filter((p) => p.id !== promoId);
    if (promoForm.id === promoId) {
      setPromoForm(EMPTY_PROMO_FORM);
    }
    await persistPromoList(nextList, isAr ? 'تم حذف كود الخصم' : 'Promo code deleted');
  };

  const handleEditPromo = (promo) => {
    setPromoForm({
      id: promo.id,
      code: promo.code,
      discountPercent: String(promo.discountPercent),
      active: promo.active !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await saveAdminSettings(settings);
      setSettings((prev) => ({ ...prev, newPassword: '' }));
      onProductsChanged();
      showToast(isAr ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved');
    } catch {
      showToast(isAr ? 'تعذر حفظ الإعدادات' : 'Could not save settings');
    }
  };

  const copyAppsScript = () => {
    navigator.clipboard?.writeText(APPS_SCRIPT_SNIPPET);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const promoCodes = settings.promoCodes || [];
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  const formatCustomerWa = (phone) => {
    const digits = String(phone || '').replace(/[^\d]/g, '');
    if (digits.startsWith('01')) return `2${digits}`;
    return digits;
  };

  const formatPaymentLabel = (payment) => {
    if (payment === 'vodafoneCash' || payment === 'instapay') {
      return isAr ? 'فودافون كاش' : 'Vodafone Cash';
    }
    return isAr ? 'الدفع عند الاستلام' : 'Cash on Delivery';
  };

  if (!token) {
    return (
      <div className="admin-login-wrap">
        <div className="admin-card" style={{ maxWidth: 420, width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <div className="brand-logo" style={{ fontSize: 18 }}>
              <span>8ENWA</span>
              <span className="brand-logo-ar">الإدارة</span>
            </div>
            <button type="button" className="lang-pill" onClick={() => setLang(isAr ? 'en' : 'ar')}>
              {isAr ? 'EN' : 'عربي'}
            </button>
          </div>
          <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 6 }}>
            {isAr ? 'تسجيل دخول لوحة التحكم' : 'Admin Dashboard Login'}
          </h1>
          <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginBottom: 20 }}>
            {isAr
              ? 'أدخل كلمة المرور لإدارة المنتجات والأوردرات. (الافتراضية: 8enwa2026)'
              : 'Enter password to manage products & orders. (Default: 8enwa2026)'}
          </p>
          <form onSubmit={handleLogin}>
            <div className="form-field">
              <label>{isAr ? 'كلمة المرور' : 'Password'}</label>
              <input
                type="password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            {loginError && <p style={{ color: 'var(--accent)', fontSize: 13, marginBottom: 12 }}>{loginError}</p>}
            <button type="submit" className="btn-primary" style={{ width: '100%', marginBottom: 10 }}>
              {isAr ? 'دخول' : 'Sign In'}
            </button>
            <button type="button" className="btn-outline" style={{ width: '100%' }} onClick={onBackToStore}>
              <BackIcon size={15} />
              <span>{isAr ? 'فتح الموقع' : 'Open Storefront'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="site-header">
        <div className="container header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="btn-outline" style={{ padding: '7px 12px' }} onClick={onBackToStore}>
              <BackIcon size={15} />
              <span>{isAr ? 'عرض الموقع' : 'View Site'}</span>
            </button>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="icon-btn"
              title={isAr ? 'فتح الموقع في نافذة جديدة' : 'Open store in new window'}
            >
              <ExternalLink size={16} />
            </a>
          </div>

          <div className="brand-logo" style={{ fontSize: 18 }}>
            <span>8ENWA</span>
            <span className="brand-logo-ar">{isAr ? 'لوحة التحكم' : 'Admin'}</span>
          </div>

          <div className="header-actions">
            <button type="button" className="lang-pill" onClick={() => setLang(isAr ? 'en' : 'ar')}>
              {isAr ? 'EN' : 'عربي'}
            </button>
            <button type="button" className="icon-btn" onClick={handleLogout} title="Logout">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>

      <main className="container" style={{ paddingTop: 28, paddingBottom: 64 }}>
        {statusMessage && <div className="admin-toast">{statusMessage}</div>}

        <div className="admin-tabs">
          <button
            type="button"
            className={`filter-pill ${tab === 'products' ? 'active' : ''}`}
            onClick={() => setTab('products')}
          >
            <Package size={15} />
            <span>{isAr ? `المنتجات (${products.length})` : `Products (${products.length})`}</span>
          </button>
          <button
            type="button"
            className={`filter-pill ${tab === 'orders' ? 'active' : ''}`}
            onClick={() => setTab('orders')}
          >
            <ShoppingBag size={15} />
            <span>{isAr ? `الأوردرات (${orders.length})` : `Orders (${orders.length})`}</span>
          </button>
          <button
            type="button"
            className={`filter-pill ${tab === 'promos' ? 'active' : ''}`}
            onClick={() => setTab('promos')}
          >
            <Tag size={15} />
            <span>{isAr ? `أكواد الخصم (${promoCodes.length})` : `Promo Codes (${promoCodes.length})`}</span>
          </button>
          <button
            type="button"
            className={`filter-pill ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <Settings size={15} />
            <span>{isAr ? 'الواتساب وفودافون كاش' : 'WhatsApp & Vodafone Cash'}</span>
          </button>
        </div>

        {tab === 'products' && (
          <div className="admin-grid">
            <div className="admin-card">
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>
                {form.id
                  ? isAr
                    ? 'تعديل منتج'
                    : 'Edit Product'
                  : isAr
                    ? 'إضافة منتج جديد'
                    : 'Add New Product'}
              </h2>
              <form onSubmit={handleSaveProduct}>
                <div className="form-field">
                  <label>{isAr ? 'اسم المنتج (عربي)' : 'Title (Arabic)'}</label>
                  <input
                    required
                    value={form.titleAr}
                    onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                    placeholder={isAr ? 'مثال: هودي غنوة' : 'e.g. هودي غنوة'}
                  />
                </div>
                <div className="form-field">
                  <label>{isAr ? 'اسم المنتج (إنجليزي)' : 'Title (English)'}</label>
                  <input
                    value={form.titleEn}
                    onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                    placeholder="8ENWA Hoodie"
                  />
                </div>

                <div className="form-field">
                  <label>{isAr ? 'السعر (ج.م)' : 'Price (EGP)'}</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="1150"
                  />
                </div>

                <div className="form-field">
                  <label>{isAr ? 'المقاسات المتاحة' : 'Available Sizes'}</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {ALL_SIZES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`size-btn ${form.sizes.includes(s) ? 'active' : ''}`}
                        style={{ minWidth: 44, height: 36 }}
                        onClick={() => toggleSize(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-field">
                  <label>
                    {isAr
                      ? `ألوان المنتج (${form.colors.length})`
                      : `Product Colors (${form.colors.length})`}
                  </label>
                  <div className="admin-color-presets">
                    {PRESET_COLORS.map((preset) => {
                      const active = form.colors.some(
                        (c) => c.hex.toLowerCase() === preset.hex.toLowerCase()
                      );
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          className={`admin-color-preset-btn ${active ? 'active' : ''}`}
                          onClick={() => togglePresetColor(preset)}
                        >
                          <span className="swatch-dot" style={{ backgroundColor: preset.hex }} />
                          <span>{isAr ? preset.nameAr : preset.nameEn}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="admin-custom-color-row">
                    <input
                      type="color"
                      value={form.customColorHex}
                      onChange={(e) => setForm({ ...form, customColorHex: e.target.value })}
                      title={isAr ? 'اختر درجة اللون' : 'Pick color'}
                      aria-label={isAr ? 'اختر درجة اللون' : 'Pick color'}
                    />
                    <input
                      type="text"
                      value={form.customColorName}
                      onChange={(e) => setForm({ ...form, customColorName: e.target.value })}
                      placeholder={isAr ? 'اسم اللون (مثال: موف، سماوي...)' : 'Color name (e.g. Sage, Mauve...)'}
                    />
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}
                      onClick={handleAddCustomColor}
                    >
                      {isAr ? 'إضافة لون' : 'Add Color'}
                    </button>
                  </div>

                  {form.colors.length > 0 && (
                    <div className="admin-selected-colors">
                      {form.colors.map((c, idx) => (
                        <span key={`${c.hex}-${idx}`} className="admin-selected-color-chip">
                          <span className="swatch-dot" style={{ backgroundColor: c.hex }} />
                          <span>{isAr ? c.nameAr : c.nameEn}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveColor(idx)}
                            aria-label="Remove color"
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-field">
                  <label className="admin-check" style={{ marginTop: 4 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(form.soldOut)}
                      onChange={(e) => setForm({ ...form, soldOut: e.target.checked })}
                    />
                    <span>{isAr ? 'نفذت الكمية (Sold Out)' : 'Mark as Sold Out'}</span>
                  </label>
                </div>

                <div className="form-field">
                  <label>{isAr ? 'الخامة' : 'Fabric / GSM'}</label>
                  <input value={form.gsmAr} onChange={(e) => setForm({ ...form, gsmAr: e.target.value })} />
                </div>

                <div className="form-field">
                  <label>{isAr ? 'الوصف' : 'Description'}</label>
                  <textarea
                    rows={2}
                    value={form.descAr}
                    onChange={(e) => setForm({ ...form, descAr: e.target.value })}
                    placeholder={isAr ? 'وصف القصة والخامة والتصميم...' : 'Fit, fabric and artwork details...'}
                  />
                </div>

                <div className="form-field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label style={{ marginBottom: 0 }}>
                      {isAr
                        ? `صور المنتج (${form.images.length} / ${MAX_PRODUCT_IMAGES})`
                        : `Product Images (${form.images.length} / ${MAX_PRODUCT_IMAGES})`}
                    </label>
                    {form.images.length > 0 && (
                      <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {isAr ? 'أول صورة هي الرئيسية' : 'First image is main'}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
                    <label
                      className="btn-outline"
                      style={{
                        padding: '8px 14px',
                        cursor: form.images.length >= MAX_PRODUCT_IMAGES ? 'not-allowed' : 'pointer',
                        opacity: form.images.length >= MAX_PRODUCT_IMAGES ? 0.5 : 1,
                        marginBottom: 0,
                      }}
                    >
                      <Upload size={14} />
                      <span>
                        {uploading
                          ? isAr
                            ? 'جاري الرفع...'
                            : 'Uploading...'
                          : isAr
                            ? 'رفع صور (حتى 10)'
                            : 'Upload Photos (up to 10)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        disabled={uploading || form.images.length >= MAX_PRODUCT_IMAGES}
                        onChange={handleImageUpload}
                      />
                    </label>
                  </div>

                  {form.images.length > 0 && (
                    <div className="admin-images-grid">
                      {form.images.map((imgSrc, idx) => (
                        <div key={`${idx}-${imgSrc.slice(0, 20)}`} className={`admin-image-tile ${idx === 0 ? 'main' : ''}`}>
                          <img src={imgSrc} alt={`preview-${idx + 1}`} />
                          {idx === 0 && (
                            <span className="admin-image-main-tag">{isAr ? 'رئيسية' : 'Main'}</span>
                          )}
                          <div className="admin-image-actions">
                            {idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => handleSetMainImage(idx)}
                                title={isAr ? 'تعيين كصورة رئيسية' : 'Set as main image'}
                                aria-label="Set main"
                              >
                                <Star size={12} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(idx)}
                              title={isAr ? 'حذف الصورة' : 'Remove image'}
                              aria-label="Remove image"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <input
                      value={form.imageUrlInput}
                      onChange={(e) => setForm({ ...form, imageUrlInput: e.target.value })}
                      placeholder={isAr ? 'أو أضف رابط صورة واضغط إضافة...' : 'Or paste image URL...'}
                      disabled={form.images.length >= MAX_PRODUCT_IMAGES}
                    />
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '8px 14px', whiteSpace: 'nowrap' }}
                      onClick={handleAddImageUrl}
                      disabled={!form.imageUrlInput.trim() || form.images.length >= MAX_PRODUCT_IMAGES}
                    >
                      {isAr ? 'إضافة' : 'Add'}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                    <Plus size={16} />
                    <span>{form.id ? (isAr ? 'حفظ التعديل' : 'Save Changes') : isAr ? 'إضافة للمتجر' : 'Add to Store'}</span>
                  </button>
                  {form.id && (
                    <button type="button" className="btn-outline" onClick={() => setForm(EMPTY_FORM)}>
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="admin-card">
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>
                {isAr ? 'المنتجات المعروضة حالياً' : 'Current Store Products'}
              </h2>
              {loading ? (
                <p style={{ color: 'var(--ink-muted)' }}>{isAr ? 'جاري التحميل...' : 'Loading...'}</p>
              ) : products.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)', padding: '24px 0' }}>
                  {isAr
                    ? 'لا توجد منتجات بعد. أضف أول قطعة من النموذج الجانبي.'
                    : 'No products yet. Add your first piece from the form.'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {products.map((p) => (
                    <div key={p.id} className="admin-list-row">
                      <img src={p.image} alt={p.titleAr} className="admin-thumb" />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontWeight: 700, fontSize: 14.5 }}>{isAr ? p.titleAr : p.titleEn}</p>
                        <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                          {p.price} {isAr ? 'ج.م' : 'EGP'} •{' '}
                          {p.soldOut ? (isAr ? 'نفذت الكمية (Sold Out)' : 'Sold Out') : (p.sizes || []).join(', ')}
                          {p.images && p.images.length > 1 && (
                            <> • {isAr ? `${p.images.length} صور` : `${p.images.length} photos`}</>
                          )}
                        </p>
                        {p.colors && p.colors.length > 0 && (
                          <div className="product-color-dots" style={{ marginTop: 4 }}>
                            {p.colors.map((c, idx) => (
                              <span
                                key={`${c.hex}-${idx}`}
                                className="product-color-dot"
                                style={{ backgroundColor: c.hex }}
                                title={isAr ? c.nameAr : c.nameEn}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="icon-btn" onClick={() => handleEditProduct(p)} aria-label="Edit">
                          <Edit3 size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: 'var(--accent)' }}
                          onClick={() => handleDeleteProduct(p.id)}
                          aria-label="Delete"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'promos' && (
          <div className="admin-grid">
            <div className="admin-card">
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>
                {promoForm.id
                  ? isAr
                    ? 'تعديل كود الخصم'
                    : 'Edit Promo Code'
                  : isAr
                    ? 'إضافة كود خصم جديد'
                    : 'Add New Promo Code'}
              </h2>
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 16 }}>
                {isAr
                  ? 'تحكم في أكواد الخصم ونسبة الخصم وتفعيلها أو إيقافها في أي وقت.'
                  : 'Create and manage promo codes, discount percentages, and active status.'}
              </p>

              <form onSubmit={handleSavePromo}>
                <div className="form-field">
                  <label>{isAr ? 'كود الخصم (بالحروف الإنجليزية)' : 'Promo Code'}</label>
                  <input
                    required
                    dir="ltr"
                    value={promoForm.code}
                    onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                    placeholder="8ENWA15"
                    style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}
                  />
                </div>

                <div className="form-field">
                  <label>{isAr ? 'نسبة الخصم (%)' : 'Discount Percentage (%)'}</label>
                  <input
                    required
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={promoForm.discountPercent}
                    onChange={(e) => setPromoForm({ ...promoForm, discountPercent: e.target.value })}
                    placeholder="15"
                  />
                </div>

                <div className="form-field">
                  <label className="admin-check" style={{ marginTop: 4 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(promoForm.active)}
                      onChange={(e) => setPromoForm({ ...promoForm, active: e.target.checked })}
                    />
                    <span>{isAr ? 'الكود مفعل ومتاح للعملاء' : 'Active (available to customers)'}</span>
                  </label>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="submit" className="btn-primary" style={{ flex: 1 }} disabled={savingPromo}>
                    <Plus size={16} />
                    <span>
                      {promoForm.id
                        ? isAr
                          ? 'حفظ التعديل'
                          : 'Save Changes'
                        : isAr
                          ? 'إضافة كود الخصم'
                          : 'Add Promo Code'}
                    </span>
                  </button>
                  {promoForm.id && (
                    <button type="button" className="btn-outline" onClick={() => setPromoForm(EMPTY_PROMO_FORM)}>
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="admin-card">
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>
                {isAr ? 'أكواد الخصم الحالية' : 'Current Promo Codes'}
              </h2>
              {promoCodes.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)', padding: '24px 0' }}>
                  {isAr
                    ? 'لا توجد أكواد خصم حالياً. أضف أول كود خصم من النموذج الجانبي.'
                    : 'No promo codes yet. Add your first code from the form.'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {promoCodes.map((promo) => {
                    const isActive = promo.active !== false;
                    return (
                      <div key={promo.id} className="admin-list-row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                          <span className="promo-code-chip" dir="ltr">
                            {promo.code}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: 14 }}>
                            {isAr ? `خصم ${promo.discountPercent}%` : `${promo.discountPercent}% OFF`}
                          </span>
                          <span className={`promo-status-pill ${isActive ? 'active' : 'paused'}`}>
                            {isActive ? (isAr ? 'مفعل' : 'Active') : isAr ? 'متوقف' : 'Paused'}
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            onClick={() => handleTogglePromoActive(promo.id)}
                            disabled={savingPromo}
                            title={isActive ? (isAr ? 'إيقاف الكود' : 'Pause code') : isAr ? 'تفعيل الكود' : 'Activate code'}
                          >
                            <Power size={13} />
                            <span>{isActive ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تفعيل' : 'Enable'}</span>
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => handleEditPromo(promo)}
                            aria-label="Edit promo"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--accent)' }}
                            onClick={() => handleDeletePromo(promo.id)}
                            disabled={savingPromo}
                            aria-label="Delete promo"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div>
            <div className="admin-kpi-grid">
              <div className="admin-card">
                <p className="section-eyebrow" style={{ marginBottom: 6 }}>{isAr ? 'إجمالي الأوردرات' : 'Total Orders'}</p>
                <p style={{ fontSize: 28, fontWeight: 800 }}>{orders.length}</p>
              </div>
              <div className="admin-card">
                <p className="section-eyebrow" style={{ marginBottom: 6 }}>{isAr ? 'أوردرات قيد الانتظار' : 'Pending Orders'}</p>
                <p style={{ fontSize: 28, fontWeight: 800 }}>{pendingCount}</p>
              </div>
              <div className="admin-card">
                <p className="section-eyebrow" style={{ marginBottom: 6 }}>{isAr ? 'إجمالي المبيعات' : 'Total Revenue'}</p>
                <p style={{ fontSize: 28, fontWeight: 800 }}>
                  {totalRevenue.toLocaleString()} {isAr ? 'ج.م' : 'EGP'}
                </p>
              </div>
            </div>

            <div className="admin-card">
              <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>
                {isAr ? 'سجل الأوردرات' : 'Orders Inbox'}
              </h2>
              {orders.length === 0 ? (
                <p style={{ color: 'var(--ink-muted)', padding: '24px 0' }}>
                  {isAr ? 'لا توجد أوردرات مستلمة حتى الآن.' : 'No orders received yet.'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {orders.map((order) => (
                    <div key={order.id} className="admin-order-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                        <div>
                          <strong>#{order.orderRef}</strong>{' '}
                          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                            • {new Date(order.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <a
                            href={`https://wa.me/${formatCustomerWa(order.customer?.phone)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-outline"
                            style={{ padding: '6px 12px', fontSize: 12 }}
                          >
                            <MessageCircle size={14} />
                            <span>{isAr ? 'واتساب العميل' : 'WhatsApp'}</span>
                          </a>
                          <select
                            className="sort-select"
                            value={order.status}
                            onChange={(e) => handleOrderStatus(order.id, e.target.value)}
                          >
                            <option value="pending">{isAr ? 'جديد' : 'Pending'}</option>
                            <option value="confirmed">{isAr ? 'تم التأكيد' : 'Confirmed'}</option>
                            <option value="shipped">{isAr ? 'تم الشحن' : 'Shipped'}</option>
                            <option value="delivered">{isAr ? 'تم التسليم' : 'Delivered'}</option>
                            <option value="cancelled">{isAr ? 'ملغي' : 'Cancelled'}</option>
                          </select>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ color: 'var(--accent)' }}
                            onClick={() => handleDeleteOrder(order.id)}
                            title={isAr ? 'مسح الأوردر نهائياً' : 'Delete order permanently'}
                            aria-label={isAr ? 'مسح الأوردر نهائياً' : 'Delete order'}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <p style={{ fontSize: 14, marginBottom: 6 }}>
                        <strong>{order.customer?.name}</strong> — {order.customer?.phone} ({order.customer?.governorateName})
                      </p>
                      <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginBottom: 10 }}>
                        {order.customer?.address} • {formatPaymentLabel(order.customer?.payment)}
                      </p>

                      {order.customer?.paymentProof && (
                        <div style={{ marginBottom: 10 }}>
                          <a
                            href={order.customer.paymentProof}
                            target="_blank"
                            rel="noreferrer"
                            style={{ fontSize: 12.5, textDecoration: 'underline', fontWeight: 600 }}
                          >
                            {isAr ? 'عرض صورة التحويل المرفقة' : 'View Transfer Screenshot'}
                          </a>
                        </div>
                      )}

                      <div style={{ backgroundColor: 'var(--bg-soft)', padding: '10px 14px', fontSize: 13 }}>
                        {(order.items || []).map((item, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                            <span>
                              {isAr ? item.titleAr : item.titleEn} ({item.size}
                              {item.colorAr || item.colorEn ? ` - ${isAr ? item.colorAr || item.colorEn : item.colorEn || item.colorAr}` : ''}) × {item.qty}
                            </span>
                            <span>{item.price * item.qty} {isAr ? 'ج.م' : 'EGP'}</span>
                          </div>
                        ))}
                        {order.discount > 0 && (
                          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', color: '#2b6b3f' }}>
                            <span>
                              {isAr ? 'الخصم' : 'Discount'}
                              {order.customer?.promoCode ? ` (${order.customer.promoCode})` : ''}
                            </span>
                            <span>-{order.discount} {isAr ? 'ج.م' : 'EGP'}</span>
                          </div>
                        )}
                        <div style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 8, fontWeight: 700, display: 'flex', justifyContent: 'space-between' }}>
                          <span>{isAr ? 'الإجمالي شامل الشحن' : 'Total incl. shipping'}</span>
                          <span>{order.total} {isAr ? 'ج.م' : 'EGP'}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'settings' && (
          <div className="admin-card" style={{ maxWidth: 680 }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 16 }}>
              {isAr ? 'إعدادات الواتساب وفودافون كاش' : 'WhatsApp & Vodafone Cash Settings'}
            </h2>
            <form onSubmit={handleSaveSettings}>
              <div className="form-field">
                <label>{isAr ? 'رقم واتساب البراند (بالكود الدولي مثل 201012345678)' : 'Brand WhatsApp Number (e.g. 201012345678)'}</label>
                <input
                  value={settings.whatsappNumber}
                  onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                  placeholder="201012345678"
                />
              </div>

              <div className="form-field">
                <label>{isAr ? 'رقم فودافون كاش للتحويل (يظهر للعميل عند اختيار فودافون كاش)' : 'Vodafone Cash Number'}</label>
                <input
                  value={settings.vodafoneCashNumber}
                  onChange={(e) => setSettings({ ...settings, vodafoneCashNumber: e.target.value })}
                  placeholder="01012345678"
                />
              </div>

              <div className="form-field">
                <label>{isAr ? 'سعر التوصيل (ج.م) — اكتب 0 للشحن المجاني' : 'Shipping Fee (EGP)'}</label>
                <input
                  type="number"
                  min="0"
                  value={settings.shippingFee}
                  onChange={(e) => setSettings({ ...settings, shippingFee: e.target.value })}
                  placeholder="65"
                />
              </div>

              <div className="form-field">
                <label>{isAr ? 'رابط Google Sheets Webhook (اختياري)' : 'Google Sheets Apps Script URL (Optional)'}</label>
                <input
                  value={settings.googleSheetWebhook}
                  onChange={(e) => setSettings({ ...settings, googleSheetWebhook: e.target.value })}
                  placeholder="https://script.google.com/macros/s/.../exec"
                />
              </div>

              <div style={{ marginBottom: 18 }}>
                <button
                  type="button"
                  onClick={() => setShowScriptHelp((v) => !v)}
                  style={{ fontSize: 13, textDecoration: 'underline', color: 'var(--ink-muted)' }}
                >
                  {isAr ? 'إزاي أربط Google Sheet في دقيقتين؟ (اضغط هنا)' : 'How to connect Google Sheets in 2 minutes?'}
                </button>
                {showScriptHelp && (
                  <div style={{ marginTop: 10, padding: 14, backgroundColor: 'var(--bg-soft)', border: '1px solid var(--border)', fontSize: 12.5 }}>
                    <p style={{ marginBottom: 8 }}>
                      {isAr
                        ? '1) افتح Google Sheet جديد -> Extensions -> Apps Script، 2) الصق الكود ده، 3) اعمل Deploy -> Web app (Who has access: Anyone) وحط الرابط فوق:'
                        : '1) Open Google Sheet -> Extensions -> Apps Script, 2) Paste code below, 3) Deploy as Web App (Anyone):'}
                    </p>
                    <pre style={{ overflowX: 'auto', backgroundColor: '#1f2021', color: '#fff', padding: 10, fontSize: 11 }} dir="ltr">
                      {APPS_SCRIPT_SNIPPET}
                    </pre>
                    <button type="button" className="btn-outline" style={{ marginTop: 8, padding: '6px 12px' }} onClick={copyAppsScript}>
                      {copiedScript ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedScript ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الكود' : 'Copy Script'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="form-field">
                <label>{isAr ? 'تغيير كلمة مرور لوحة التحكم (اتركه فارغاً للإبقاء على الحالية)' : 'New Admin Password (leave blank to keep current)'}</label>
                <input
                  type="password"
                  value={settings.newPassword}
                  onChange={(e) => setSettings({ ...settings, newPassword: e.target.value })}
                  placeholder="••••••••"
                />
              </div>

              <button type="submit" className="btn-primary">
                {isAr ? 'حفظ الإعدادات' : 'Save Settings'}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
