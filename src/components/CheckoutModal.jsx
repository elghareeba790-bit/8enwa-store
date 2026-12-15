import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, Upload, X } from 'lucide-react';
import { GOVERNORATES } from '../data/products';
import { compressImageToDataUrl, createOrder } from '../lib/storeApi';

export default function CheckoutModal({
  isOpen,
  onClose,
  items,
  appliedPromo,
  publicSettings,
  lang,
  t,
  formatPrice,
  onOrderComplete,
}) {
  const [form, setForm] = useState({
    name: '',
    phone: '',
    governorate: 'cairo',
    address: '',
    payment: 'cod',
  });
  const [paymentProof, setPaymentProof] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  if (!isOpen) return null;

  const subtotal = items.reduce((s, item) => s + item.price * item.qty, 0);
  const discountPercent = appliedPromo ? Number(appliedPromo.discountPercent) || 0 : 0;
  const discount = discountPercent > 0 ? Math.round((subtotal * discountPercent) / 100) : 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const selectedGov = GOVERNORATES.find((g) => g.id === form.governorate) || GOVERNORATES[0];
  const shippingFee = Number(publicSettings?.shippingFee ?? 65);
  const total = afterDiscount + shippingFee;

  const buildWhatsappUrl = (order) => {
    const waNumber = String(publicSettings?.whatsappNumber || '').replace(/[^\d]/g, '');
    const itemLines = (order.items || [])
      .map((i) => {
        const colorPart = i.colorAr || i.colorEn ? ` - ${i.colorAr || i.colorEn}` : '';
        return `- ${i.titleAr || i.titleEn} (${i.size}${colorPart}) × ${i.qty}`;
      })
      .join('\n');
    const paymentLabel =
      order.customer.payment === 'vodafoneCash' ? 'فودافون كاش (تم إرفاق صورة التحويل)' : 'الدفع عند الاستلام';
    const promoLine =
      order.discount > 0
        ? `الخصم (${order.customer?.promoCode || 'PROMO'} - ${order.customer?.promoPercent || discountPercent}%): -${order.discount} ج.م`
        : null;
    const text = [
      `طلب جديد من متجر 8enwa (غنوة)`,
      `رقم الطلب: ${order.orderRef}`,
      `الاسم: ${order.customer.name}`,
      `الموبايل: ${order.customer.phone}`,
      `المحافظة: ${order.customer.governorateName}`,
      `العنوان: ${order.customer.address}`,
      `الدفع: ${paymentLabel}`,
      `القطع:`,
      itemLines,
      promoLine,
      `الإجمالي شامل الشحن: ${order.total} ج.م`,
    ]
      .filter(Boolean)
      .join('\n');

    if (!waNumber) {
      return `https://wa.me/?text=${encodeURIComponent(text)}`;
    }
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
  };

  const handleProofUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    setErrorMsg('');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPaymentProof(dataUrl);
    } catch {
      setErrorMsg(lang === 'ar' ? 'تعذر قراءة صورة التحويل.' : 'Could not read transfer image.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.payment === 'vodafoneCash' && !paymentProof) {
      setErrorMsg(
        lang === 'ar'
          ? 'من فضلك أرفق صورة التحويل أولاً لتنفيذ الطلب.'
          : 'Please attach the Vodafone Cash transfer screenshot first.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const order = await createOrder({
        customer: {
          ...form,
          governorateName: lang === 'ar' ? selectedGov.nameAr : selectedGov.nameEn,
          ...(appliedPromo ? { promoCode: appliedPromo.code, promoPercent: discountPercent } : {}),
          ...(form.payment === 'vodafoneCash' ? { paymentProof } : {}),
        },
        items,
        promoApplied: Boolean(appliedPromo),
        subtotal,
        discount,
        shippingFee,
        total,
      });
      setConfirmedOrder(order);
      onOrderComplete();
      const waUrl = buildWhatsappUrl(order);
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch {
      setErrorMsg(lang === 'ar' ? 'تعذر إرسال الطلب، حاول مرة أخرى.' : 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmedOrder(null);
    setPaymentProof('');
    setErrorMsg('');
    onClose();
  };

  return (
    <>
      <div className="backdrop" onClick={handleClose} />
      <div className="modal-center narrow" role="dialog" aria-modal="true">
        <div className="drawer-header">
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>
              {confirmedOrder ? t.checkout.confirmedTitle : t.checkout.title}
            </h2>
            {!confirmedOrder && <p style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>{t.checkout.subtitle}</p>}
          </div>
          <button type="button" onClick={handleClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: 24 }}>
          {confirmedOrder ? (
            <div style={{ textAlign: 'center', padding: '18px 8px' }}>
              <CheckCircle2 size={46} style={{ margin: '0 auto 14px', color: '#2b6b3f' }} />
              <h3 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>{t.checkout.confirmedTitle}</h3>
              <p style={{ color: 'var(--ink-muted)', marginBottom: 18 }}>{t.checkout.confirmedMsg}</p>
              <div
                style={{
                  backgroundColor: 'var(--bg-soft)',
                  border: '1px solid var(--border)',
                  padding: '12px 18px',
                  display: 'inline-block',
                  marginBottom: 20,
                }}
              >
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{t.checkout.orderId}: </span>
                <strong>{confirmedOrder.orderRef}</strong>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <a
                  href={buildWhatsappUrl(confirmedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary"
                  style={{ width: '100%' }}
                >
                  <MessageCircle size={17} />
                  <span>{lang === 'ar' ? 'فتح شات الواتساب لإرسال الأوردر' : 'Open WhatsApp Chat'}</span>
                </a>
                <button type="button" className="btn-outline" onClick={handleClose}>
                  {t.checkout.done}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label>{t.checkout.name}</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={lang === 'ar' ? 'أحمد محمد' : 'Ahmed Mohamed'}
                />
              </div>
              <div className="form-field">
                <label>{t.checkout.phone}</label>
                <input
                  required
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="01012345678"
                />
              </div>
              <div className="form-field">
                <label>{t.checkout.governorate}</label>
                <select
                  value={form.governorate}
                  onChange={(e) => setForm({ ...form, governorate: e.target.value })}
                >
                  {GOVERNORATES.map((gov) => (
                    <option key={gov.id} value={gov.id}>
                      {lang === 'ar' ? gov.nameAr : gov.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>{t.checkout.address}</label>
                <input
                  required
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder={lang === 'ar' ? 'الزمالك، شارع 26 يوليو...' : 'Zamalek, 26th of July St...'}
                />
              </div>
              <div className="form-field">
                <label>{t.checkout.payment}</label>
                <select
                  value={form.payment}
                  onChange={(e) => {
                    setForm({ ...form, payment: e.target.value });
                    setErrorMsg('');
                  }}
                >
                  <option value="cod">{t.checkout.cod}</option>
                  <option value="vodafoneCash">{t.checkout.vodafoneCash}</option>
                </select>
              </div>

              {form.payment === 'vodafoneCash' && (
                <div
                  style={{
                    backgroundColor: 'var(--bg-soft)',
                    border: '1px solid var(--border)',
                    padding: '12px 14px',
                    fontSize: 13,
                    marginBottom: 14,
                  }}
                >
                  {publicSettings?.vodafoneCashNumber && (
                    <p style={{ marginBottom: 10 }}>
                      {lang === 'ar' ? 'حول المبلغ على فودافون كاش:' : 'Transfer to Vodafone Cash:'}{' '}
                      <strong dir="ltr">{publicSettings.vodafoneCashNumber}</strong>
                    </p>
                  )}
                  <label className="btn-outline" style={{ padding: '8px 14px', cursor: 'pointer', width: '100%' }}>
                    <Upload size={14} />
                    <span>
                      {uploadingProof
                        ? lang === 'ar'
                          ? 'جاري تجهيز الصورة...'
                          : 'Uploading...'
                        : paymentProof
                          ? lang === 'ar'
                            ? 'تم إرفاق صورة التحويل (تغيير)'
                            : 'Screenshot attached (Change)'
                          : lang === 'ar'
                            ? 'إرفاق صورة التحويل (إجباري)'
                            : 'Attach Transfer Screenshot (Required)'}
                    </span>
                    <input type="file" accept="image/*" hidden onChange={handleProofUpload} />
                  </label>
                  {paymentProof && (
                    <img
                      src={paymentProof}
                      alt="Transfer proof"
                      style={{ marginTop: 10, maxHeight: 120, border: '1px solid var(--border)' }}
                    />
                  )}
                </div>
              )}

              <div
                style={{
                  backgroundColor: 'var(--bg-soft)',
                  border: '1px solid var(--border)',
                  padding: 14,
                  marginBottom: 18,
                  fontSize: 13.5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span>{t.cart.subtotal}</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, color: '#2b6b3f' }}>
                    <span>
                      {t.cart.discount} ({appliedPromo?.code} - {discountPercent}%)
                    </span>
                    <span>-{formatPrice(discount)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span>{t.checkout.shipping}</span>
                  <span>{shippingFee === 0 ? t.checkout.free : formatPrice(shippingFee)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--border)',
                    paddingTop: 8,
                    fontWeight: 700,
                    fontSize: 15.5,
                  }}
                >
                  <span>{t.checkout.total}</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>

              {errorMsg && <p style={{ color: 'var(--accent)', fontSize: 13, marginBottom: 12 }}>{errorMsg}</p>}

              <button type="submit" disabled={submitting} className="btn-primary" style={{ width: '100%' }}>
                {submitting ? (lang === 'ar' ? 'جاري تسجيل الطلب...' : 'Placing order...') : t.checkout.placeOrder}
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}
