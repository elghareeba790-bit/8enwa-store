import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';

export default function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  lang,
  t,
  formatPrice,
  promoCodes = [],
  appliedPromo,
  onApplyPromo,
  onProceedCheckout,
}) {
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState(false);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discountPercent = appliedPromo ? Number(appliedPromo.discountPercent) || 0 : 0;
  const discount = discountPercent > 0 ? Math.round((subtotal * discountPercent) / 100) : 0;
  const total = Math.max(0, subtotal - discount);

  const handlePromoSubmit = (e) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoError(true);
      return;
    }
    const matched = promoCodes.find(
      (p) => p.active !== false && String(p.code || '').trim().toUpperCase() === code && Number(p.discountPercent) > 0
    );
    if (matched) {
      onApplyPromo({ code: matched.code, discountPercent: Number(matched.discountPercent) });
      setPromoError(false);
    } else {
      setPromoError(true);
    }
  };

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside className="drawer" aria-label={t.cart.title}>
        <div className="drawer-header">
          <h2 style={{ fontSize: 16, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            {t.cart.title} ({items.reduce((s, i) => s + i.qty, 0)})
          </h2>
          <button type="button" onClick={onClose} aria-label="Close cart">
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 16px' }}>
              <ShoppingBag size={36} strokeWidth={1.3} style={{ margin: '0 auto 14px', color: 'var(--ink-muted)' }} />
              <p style={{ color: 'var(--ink-muted)', marginBottom: 20 }}>{t.cart.empty}</p>
              <button type="button" className="btn-primary" onClick={onClose}>
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.key} className="cart-item">
                <img src={item.image} alt={lang === 'ar' ? item.titleAr : item.titleEn} />
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <p style={{ fontWeight: 600, fontSize: 14 }}>
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </p>
                    <button
                      type="button"
                      onClick={() => onRemove(item.key)}
                      aria-label={t.cart.remove}
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', margin: '4px 0 10px', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span>{t.spotlight.size}: {item.size}</span>
                    {(item.colorAr || item.colorEn) && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        • {t.spotlight.color}:{' '}
                        {item.colorHex && (
                          <span className="swatch-dot" style={{ backgroundColor: item.colorHex, width: 10, height: 10 }} />
                        )}
                        {lang === 'ar' ? item.colorAr || item.colorEn : item.colorEn || item.colorAr}
                      </span>
                    )}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="qty-control">
                      <button type="button" onClick={() => onUpdateQty(item.key, item.qty - 1)}>
                        <Minus size={13} />
                      </button>
                      <span>{item.qty}</span>
                      <button type="button" onClick={() => onUpdateQty(item.key, item.qty + 1)}>
                        <Plus size={13} />
                      </button>
                    </div>
                    <strong style={{ fontSize: 13.5 }}>{formatPrice(item.price * item.qty)}</strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="drawer-footer">
            <form onSubmit={handlePromoSubmit} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <input
                type="text"
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value);
                  if (promoError) setPromoError(false);
                }}
                placeholder={t.cart.promoPlaceholder}
                style={{
                  flex: 1,
                  border: '1px solid var(--border)',
                  padding: '9px 12px',
                  fontSize: 13,
                  backgroundColor: '#fff',
                  outline: 'none',
                }}
              />
              <button type="submit" className="btn-outline" style={{ padding: '9px 16px' }}>
                {t.cart.apply}
              </button>
            </form>
            {promoError && <p style={{ color: 'var(--accent)', fontSize: 12, marginBottom: 10 }}>{t.cart.promoInvalid}</p>}
            {appliedPromo && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#2b6b3f', fontSize: 12, marginBottom: 10 }}>
                <span>
                  {lang === 'ar'
                    ? `تم تطبيق خصم ${discountPercent}% (${appliedPromo.code})`
                    : `${discountPercent}% off applied (${appliedPromo.code})!`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onApplyPromo(null);
                    setPromoInput('');
                  }}
                  aria-label="Remove promo"
                  style={{ color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 6 }}>
              <span>{t.cart.subtotal}</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, color: '#2b6b3f', marginBottom: 6 }}>
                <span>
                  {t.cart.discount} ({discountPercent}%)
                </span>
                <span>-{formatPrice(discount)}</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 700, marginBottom: 8 }}>
              <span>{t.checkout.total}</span>
              <span>{formatPrice(total)}</span>
            </div>
            <p style={{ fontSize: 12, color: 'var(--ink-muted)', marginBottom: 14 }}>{t.cart.shippingNote}</p>
            <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={onProceedCheckout}>
              {t.cart.checkout}
            </button>
          </div>
        )}
      </aside>
    </>
  );
}
