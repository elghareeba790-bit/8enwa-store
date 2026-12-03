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
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';

import {
  adminLogin,
  compressImageToDataUrl,
  deleteOrder,
  deleteProduct,
  fetchAdminOverview,
  saveAdminSettings,
  saveProduct,
  updateOrderStatus,
} from '../lib/storeApi';

const ALL_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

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
  soldOut: false,
  image: '/images/hoodie-charcoal.jpg',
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
    newPassword: '',
  });

  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [showScriptHelp, setShowScriptHelp] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const showToast = (msg) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(''), 2800);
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
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, image: dataUrl }));
      showToast(isAr ? 'تم تجهيز الصورة بنجاح' : 'Image ready');
    } catch {
      showToast(isAr ? 'حدث خطأ أثناء قراءة الصورة' : 'Image error');
    } finally {
      setUploading(false);
    }
  };

  const toggleSize = (s) => {
    setForm((prev) => {
      const exists = prev.sizes.includes(s);
      const next = exists ? prev.sizes.filter((x) => x !== s) : [...prev.sizes, s];
      return { ...prev, sizes: next.length > 0 ? next : prev.sizes };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    const payload = {
      titleAr: form.titleAr.trim(),
      titleEn: form.titleEn.trim() || form.titleAr.trim(),
      price: Number(form.price) || 0,
      gsmAr: form.gsmAr.trim(),
      gsm: form.gsm.trim(),
      descAr: form.descAr.trim(),
      descEn: form.descEn.trim() || form.descAr.trim(),
      image: form.image.trim() || '/images/hoodie-charcoal.jpg',
      sizes: form.soldOut ? [] : form.sizes,
    };

    const isEdit = Boolean(form.id);
    await saveProduct({ ...payload, id: form.id }, isEdit);
    setForm(EMPTY_FORM);
    await fetchOverview(token);
    onProductsChanged();
    showToast(isEdit ? (isAr ? 'تم تحديث المنتج' : 'Product updated') : isAr ? 'تم إضافة المنتج' : 'Product added');
  };

  const handleEditProduct = (prod) => {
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
      soldOut: Boolean(prod.soldOut) || (Array.isArray(prod.sizes) && prod.sizes.length === 0),
      image: prod.image || '/images/hoodie-charcoal.jpg',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteProduct = async (id) => {
    await deleteProduct(id);
    await fetchOverview(token);
    onProductsChanged();
    showToast(isAr ? 'تم حذف المنتج' : 'Product deleted');
  };

  const handleOrderStatus = async (orderId, nextStatus) => {
    await updateOrderStatus(orderId, nextStatus);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)));
    showToast(isAr ? 'تم تحديث حالة الأوردر' : 'Order status updated');
  };

  const handleDeleteOrder = async (orderId) => {
    await deleteOrder(orderId);
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
    showToast(isAr ? 'تم مسح الأوردر نهائياً' : 'Order deleted permanently');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await saveAdminSettings(settings);
    setSettings((prev) => ({ ...prev, newPassword: '' }));
    onProductsChanged();
    showToast(isAr ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved');
  };

  const copyAppsScript = () => {
    navigator.clipboard?.writeText(APPS_SCRIPT_SNIPPET);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const BackIcon = isAr ? ArrowRight : ArrowLeft;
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
                  <label>{isAr ? 'صورة المنتج' : 'Product Image'}</label>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                    <label className="btn-outline" style={{ padding: '8px 14px', cursor: 'pointer', marginBottom: 0 }}>
                      <Upload size={14} />
                      <span>{uploading ? (isAr ? 'جاري الرفع...' : 'Uploading...') : isAr ? 'رفع صورة' : 'Upload File'}</span>
                      <input type="file" accept="image/*" hidden onChange={handleImageUpload} />
                    </label>
                    {form.image && (
                      <img
                        src={form.image}
                        alt="preview"
                        style={{ width: 44, height: 54, objectFit: 'cover', border: '1px solid var(--border)' }}
                      />
                    )}
                  </div>
                  <input
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    placeholder="/images/hoodie-charcoal.jpg"
                  />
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
                        </p>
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
                              {isAr ? item.titleAr : item.titleEn} ({item.size}) × {item.qty}
                            </span>
                            <span>{item.price * item.qty} {isAr ? 'ج.م' : 'EGP'}</span>
                          </div>
                        ))}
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
