import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Ruler, X } from 'lucide-react';

export function ProductModal({ product, onClose, lang, t, formatPrice, onAddToCart, onOpenSizeChart }) {
  const [size, setSize] = useState('M');
  const [selectedColor, setSelectedColor] = useState(null);
  const [added, setAdded] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (product) {
      setSize(product.sizes?.[1] || product.sizes?.[0] || 'M');
      setSelectedColor(Array.isArray(product.colors) && product.colors.length > 0 ? product.colors[0] : null);
      setAdded(false);
      setActiveImageIdx(0);
    }
  }, [product]);

  if (!product) return null;

  const isAr = lang === 'ar';
  const images =
    Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : [product.image || '/images/hoodie-charcoal.jpg'];
  const safeIdx = Math.min(activeImageIdx, images.length - 1);
  const currentImage = images[safeIdx];

  const isSoldOut = Boolean(product.soldOut) || (Array.isArray(product.sizes) && product.sizes.length === 0);
  const sizes = isSoldOut ? [] : product.sizes || ['S', 'M', 'L', 'XL'];
  const colors = Array.isArray(product.colors) ? product.colors : [];
  const activeColor = selectedColor || colors[0] || null;

  const goNext = () => setActiveImageIdx((prev) => (prev + 1) % images.length);
  const goPrev = () => setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || images.length <= 1) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(diff) < 35) return;
    if (diff < 0) {
      isAr ? goPrev() : goNext();
    } else {
      isAr ? goNext() : goPrev();
    }
  };

  const handleAdd = () => {
    if (isSoldOut) return;
    onAddToCart(product, size, activeColor);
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
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          }}
        >
          <div className="product-modal-gallery">
            <div
              className="product-modal-main-img"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <img
                src={currentImage}
                alt={isAr ? product.titleAr : product.titleEn}
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    className="gallery-arrow-btn prev"
                    onClick={isAr ? goNext : goPrev}
                    aria-label={isAr ? 'الصورة السابقة' : 'Previous image'}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className="gallery-arrow-btn next"
                    onClick={isAr ? goPrev : goNext}
                    aria-label={isAr ? 'الصورة التالية' : 'Next image'}
                  >
                    <ChevronRight size={18} />
                  </button>
                  <span className="gallery-counter">
                    {safeIdx + 1} / {images.length}
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="product-modal-thumbs">
                {images.map((imgUrl, idx) => (
                  <button
                    key={`${idx}-${imgUrl.slice(0, 24)}`}
                    type="button"
                    className={`gallery-thumb-btn ${idx === safeIdx ? 'active' : ''}`}
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`Photo ${idx + 1}`}
                  >
                    <img src={imgUrl} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ padding: 28, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <p className="section-eyebrow" style={{ marginBottom: 8 }}>
                  {isAr ? product.gsmAr : product.gsm}
                </p>
                <button type="button" onClick={onClose} aria-label="Close">
                  <X size={20} />
                </button>
              </div>

              <h2 className="spotlight-title" style={{ fontSize: 26 }}>
                {isAr ? product.titleAr : product.titleEn}
              </h2>
              <p className="spotlight-price">{formatPrice(product.price)}</p>
              <p className="tax-note">{t.spotlight.taxNote}</p>
              {(product.descAr || product.descEn) && (
                <p style={{ color: 'var(--ink-muted)', fontSize: 14, marginBottom: 20 }}>
                  {isAr ? product.descAr : product.descEn}
                </p>
              )}

              {colors.length > 0 && (
                <>
                  <div className="option-label">
                    <span>
                      {t.spotlight.color}:{' '}
                      <strong style={{ color: 'var(--ink-strong)' }}>
                        {isAr ? activeColor?.nameAr : activeColor?.nameEn}
                      </strong>
                    </span>
                  </div>
                  <div className="swatches-row">
                    {colors.map((c, idx) => {
                      const isSelected =
                        activeColor &&
                        activeColor.hex?.toLowerCase() === c.hex?.toLowerCase() &&
                        activeColor.nameAr === c.nameAr;
                      return (
                        <button
                          key={`${c.hex}-${idx}`}
                          type="button"
                          className={`swatch-chip ${isSelected ? 'active' : ''}`}
                          onClick={() => setSelectedColor(c)}
                        >
                          <span className="swatch-dot" style={{ backgroundColor: c.hex }} />
                          <span>{isAr ? c.nameAr : c.nameEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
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
