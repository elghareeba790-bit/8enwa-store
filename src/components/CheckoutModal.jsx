import React, { useState } from 'react';
import { CheckCircle2, MessageCircle, X } from 'lucide-react';
import { GOVERNORATES } from '../data/products';

export default function CheckoutModal({
  isOpen,
  onClose,
  items,
  promoApplied,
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
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  if (!isOpen) return null;

  const subtotal = items.reduce((s, item) => s + item.price * item.qty, 0);
  const discount = promoApplied ? Math.round(subtotal * 0.1) : 0;
  const afterDiscount = subtotal - discount;
  const selectedGov = GOVERNORATES.find((g) => g.id === form.governorate) || GOVERNORATES[0];
  const freeShipping = afterDiscount >= 2000 && (form.governorate === 'cairo' || form.governorate === 'giza');
  const shippingFee = freeShipping ? 0 : selectedGov.fee;
  const total = afterDiscount + shippingFee;

  const buildWhatsappUrl = (order) => {
    const waNumber = String(publicSettings?.whatsappNumber || '').replace(/[^\d]/g, '');
    const itemLines = (order.items || [])
      .map((i) => `- ${i.titleAr || i.titleEn} (${i.size}) × ${i.qty}`)
      .join('\n');
    const paymentLabel =
      order.customer.payment === 'vodafoneCash' ? 'فودافون كاش' : 'الدفع عند الاستلام';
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
      `الإجمالي شامل الشحن: ${order.total} ج.م`,
    ].join('\n');

    if (!waNumber) {
      return `https://wa.me/?text=${encodeURIComponent(text)}`;
    }
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: {
            ...form,
            governorateName: lang === 'ar' ? selectedGov.nameAr : selectedGov.nameEn,
          },
          items,
          promoApplied,
          subtotal,
          discount,
          shippingFee,
          total,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.order) {
        throw new Error(data.error || 'Order failed');
      }
      setConfirmedOrder(data.order);
      onOrderComplete();
    } catch {
      setErrorMsg(lang === 'ar' ? 'تعذر إرسال الطلب، حاول مرة أخرى.' : 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmedOrder(null);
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
                  <span>{lang === 'ar' ? 'إرسال وتأكيد الأوردر على واتساب' : 'Send Order via WhatsApp'}</span>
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
                <select value={form.payment} onChange={(e) => setForm({ ...form, payment: e.target.value })}>
                  <option value="cod">{t.checkout.cod}</option>
                  <option value="vodafoneCash">{t.checkout.vodafoneCash}</option>
                </select>
              </div>

              {form.payment === 'vodafoneCash' && publicSettings?.vodafoneCashNumber && (
                <div
                  style={{
                    backgroundColor: 'var(--bg-soft)',
                    border: '1px solid var(--border)',
                    padding: '10px 14px',
                    fontSize: 13,
                    marginBottom: 14,
                  }}
                >
                  {lang === 'ar' ? 'رقم فودافون كاش للتحويل:' : 'Vodafone Cash Number:'}{' '}
                  <strong dir="ltr">{publicSettings.vodafoneCashNumber}</strong>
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
                  <span>{formatPrice(afterDiscount)}</span>
                </div>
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
