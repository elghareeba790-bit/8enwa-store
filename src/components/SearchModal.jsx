import React, { useState } from 'react';
import { Search, X } from 'lucide-react';

export default function SearchModal({ isOpen, onClose, products = [], lang, t, formatPrice, onSelectProduct }) {
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const results = q
    ? products.filter(
        (p) =>
          (p.titleEn || '').toLowerCase().includes(q) ||
          (p.titleAr || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      )
    : [];

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="modal-center narrow" role="dialog" aria-modal="true">
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
            <Search size={18} />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.search.placeholder}
              style={{ border: 'none', outline: 'none', width: '100%', fontSize: 15 }}
            />
          </div>
          <button type="button" onClick={onClose} aria-label="Close search">
            <X size={20} />
          </button>
        </div>
        <div style={{ padding: 22, maxHeight: 420, overflowY: 'auto' }}>
          {!q ? (
            <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>{t.search.hint}</p>
          ) : results.length === 0 ? (
            <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>{t.search.noResults}</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectProduct(item);
                    onClose();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    textAlign: 'start',
                    paddingBottom: 12,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <img
                    src={item.image}
                    alt={lang === 'ar' ? item.titleAr : item.titleEn}
                    style={{ width: 56, height: 70, objectFit: 'cover', backgroundColor: 'var(--bg-card)' }}
                  />
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 14 }}>
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </p>
                    <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>{formatPrice(item.price)}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
