import React, { useEffect, useState } from 'react';
import { Check, Ruler, X } from 'lucide-react';

export function ProductModal({ product, onClose, lang, t, formatPrice, onAddToCart, onOpenSizeChart }) {
  const [size, setSize] = useState('M');
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (product) {
      setSize(product.sizes?.[1] || product.sizes?.[0] || 'M');
      setAdded(false);
    }
  }, [product]);

  if (!product) return null;

  const isSoldOut = Boolean(product.soldOut) || (Array.isArray(product.sizes) && product.sizes.length === 0);
  const sizes = isSoldOut ? [] : product.sizes || ['S', 'M', 'L', 'XL'];

  const handleAdd = () => {
    if (isSoldOut) return;
    onAddToCart(product, size);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="modal-center" role="dialog" aria-modal="true">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          }}
        >
          <div style={{ backgroundColor: 'var(--bg-card)', aspectRatio: '3 / 4', maxHeight: 540, overflow: 'hidden' }}>
            <img
              src={product.image}
              alt={lang === 'ar' ? product.titleAr : product.titleEn}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <div style={{ padding: 28, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <p className="section-eyebrow" style={{ marginBottom: 8 }}>
                  {lang === 'ar' ? product.gsmAr : product.gsm}
                </p>
                <button type="button" onClick={onClose} aria-label="Close">
                  <X size={20} />
                </button>
              </div>

              <h2 className="spotlight-title" style={{ fontSize: 26 }}>
                {lang === 'ar' ? product.titleAr : product.titleEn}
              </h2>
              <p className="spotlight-price">{formatPrice(product.price)}</p>
              <p className="tax-note">{t.spotlight.taxNote}</p>
              {(product.descAr || product.descEn) && (
                <p style={{ color: 'var(--ink-muted)', fontSize: 14, marginBottom: 20 }}>
                  {lang === 'ar' ? product.descAr : product.descEn}
                </p>
              )}

              <div className="option-label">
                <span>
                  {t.spotlight.size}: <strong style={{ color: 'var(--ink-strong)' }}>{size}</strong>
                </span>
                <button
                  type="button"
                  onClick={onOpenSizeChart}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'underline' }}
                >
                  <Ruler size={14} />
                  <span>{t.spotlight.sizeGuide}</span>
                </button>
              </div>
              <div className="sizes-row">
                {sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`size-btn ${size === s ? 'active' : ''}`}
                    onClick={() => setSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={isSoldOut}
              style={{ width: '100%', opacity: isSoldOut ? 0.55 : 1 }}
              onClick={handleAdd}
            >
              {isSoldOut ? (
                t.catalog.soldOut
              ) : added ? (
                <>
                  <Check size={16} />
                  <span>{t.spotlight.added}</span>
                </>
              ) : (
                t.spotlight.addToCart
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export function SizeChartModal({ isOpen, onClose, t }) {
  if (!isOpen) return null;

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="modal-center narrow" role="dialog" aria-modal="true">
        <div className="drawer-header">
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t.sizeChart.title}</h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div style={{ padding: 24 }}>
          <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginBottom: 14 }}>{t.sizeChart.note}</p>
          <table className="size-table">
            <thead>
              <tr>
                <th>{t.sizeChart.size}</th>
                <th>{t.sizeChart.chest}</th>
                <th>{t.sizeChart.length}</th>
                <th>{t.sizeChart.shoulder}</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['S', '60 cm', '68 cm', '58 cm'],
                ['M', '63 cm', '71 cm', '60 cm'],
                ['L', '66 cm', '74 cm', '62 cm'],
                ['XL', '69 cm', '77 cm', '64 cm'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td>
                    <strong>{row[0]}</strong>
                  </td>
                  <td>{row[1]}</td>
                  <td>{row[2]}</td>
                  <td>{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function PolicyModal({ policyType, onClose, t, customContactBody }) {
  if (!policyType) return null;

  const contentMap = {
    shipping: { title: t.policies.shippingTitle, body: t.policies.shippingBody },
    refund: { title: t.policies.refundTitle, body: t.policies.refundBody },
    contact: { title: t.policies.contactTitle, body: customContactBody || t.policies.contactBody },
  };
  const active = contentMap[policyType] || contentMap.contact;

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="modal-center narrow" role="dialog" aria-modal="true">
        <div className="drawer-header">
          <h3 style={{ fontSize: 16, fontWeight: 700 }}>{active.title}</h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div style={{ padding: 24 }}>
          <p style={{ fontSize: 14.5, lineHeight: 1.75, color: 'var(--ink)' }}>{active.body}</p>
        </div>
      </div>
    </>
  );
}
