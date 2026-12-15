import React, { useCallback, useEffect, useState } from 'react';
import { ShoppingBag } from 'lucide-react';
import Header from './components/Header';
import HeroSlider from './components/HeroSlider';
import CartDrawer from './components/CartDrawer';
import CheckoutModal from './components/CheckoutModal';
import SearchModal from './components/SearchModal';
import AdminDashboard from './components/AdminDashboard';
import { PolicyModal, ProductModal, SizeChartModal } from './components/ProductModal';
import { TRANSLATIONS } from './data/translations';
import { fetchProducts, fetchPublicSettings } from './lib/storeApi';

export default function App() {
  const [lang, setLang] = useState('ar');
  const [route, setRoute] = useState(() => (window.location.hash === '#/admin' ? 'admin' : 'store'));
  const [products, setProducts] = useState([]);
  const [publicSettings, setPublicSettings] = useState({
    whatsappNumber: '',
    vodafoneCashNumber: '',
    brandEmail: '',
    promoCodes: [],
    siteConfig: {},
  });
  const [cart, setCart] = useState([]);
  const [appliedPromo, setAppliedPromo] = useState(null);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [policyType, setPolicyType] = useState(null);

  const t = TRANSLATIONS[lang];
  const siteConfig = publicSettings.siteConfig || {};
  const isAr = lang === 'ar';

  const loadStoreData = useCallback(async () => {
    try {
      const [prods, pubSettings] = await Promise.all([
        fetchProducts(),
        fetchPublicSettings(),
      ]);
      setProducts(prods);
      setPublicSettings(pubSettings);
      setAppliedPromo((prev) => {
        if (!prev) return null;
        const match = (pubSettings.promoCodes || []).find(
          (p) => p.active !== false && String(p.code).toUpperCase() === String(prev.code).toUpperCase()
        );
        return match ? { code: match.code, discountPercent: Number(match.discountPercent) } : null;
      });
    } catch {
      // Ignore transient network errors on initial load
    }
  }, []);

  useEffect(() => {
    loadStoreData();
  }, [loadStoreData]);

  useEffect(() => {
    const handleHash = () => {
      setRoute(window.location.hash === '#/admin' ? 'admin' : 'store');
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (siteConfig.bgColor) root.style.setProperty('--bg', siteConfig.bgColor);
    if (siteConfig.textColor) {
      root.style.setProperty('--ink', siteConfig.textColor);
      root.style.setProperty('--ink-strong', siteConfig.textColor);
    }
    if (siteConfig.accentColor) {
      root.style.setProperty('--border-dark', siteConfig.accentColor);
    }
  }, [siteConfig.bgColor, siteConfig.textColor, siteConfig.accentColor]);

  const openAdmin = () => {
    window.location.hash = '#/admin';
    setRoute('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToStore = () => {
    window.location.hash = '';
    setRoute('store');
    loadStoreData();
  };

  const formatPrice = (amount) => {
    const formatted = Number(amount || 0).toLocaleString(isAr ? 'ar-EG' : 'en-US');
    return `${t.catalog.currencyPrefix}${formatted}${t.catalog.currencySuffix}`;
  };

  const handleAddToCart = (product, size, color) => {
    const chosenSize = size || product.sizes?.[1] || product.sizes?.[0] || 'M';
    const chosenColor = color || (Array.isArray(product.colors) && product.colors.length > 0 ? product.colors[0] : null);
    const colorPart = chosenColor ? `__${chosenColor.hex || chosenColor.nameEn || chosenColor.nameAr}` : '';
    const key = `${product.id}__${chosenSize}${colorPart}`;

    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) => (item.key === key ? { ...item, qty: item.qty + 1 } : item));
      }
      return [
        ...prev,
        {
          key,
          id: product.id,
          titleEn: product.titleEn,
          titleAr: product.titleAr,
          price: product.price,
          image: product.image,
          size: chosenSize,
          colorAr: chosenColor?.nameAr || '',
          colorEn: chosenColor?.nameEn || '',
          colorHex: chosenColor?.hex || '',
          qty: 1,
        },
      ];
    });
  };

  const handleUpdateQty = (key, nextQty) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) => prev.map((item) => (item.key === key ? { ...item, qty: nextQty } : item)));
  };

  const handleRemoveItem = (key) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleOrderComplete = () => {
    setCart([]);
    setAppliedPromo(null);
    loadStoreData();
  };

  if (route === 'admin') {
    return (
      <AdminDashboard
        lang={lang}
        setLang={setLang}
        onBackToStore={backToStore}
        onProductsChanged={loadStoreData}
      />
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const brandEn = siteConfig.brandNameEn || '8ENWA';
  const brandAr = siteConfig.brandNameAr || 'غنوة';
  const storyTitle = (isAr ? siteConfig.storyTitleAr : siteConfig.storyTitleEn) || t.mission.eyebrow;
  const storyText = (isAr ? siteConfig.storyTextAr : siteConfig.storyTextEn) || t.mission.quote;
  const storySub = (isAr ? siteConfig.storySubAr : siteConfig.storySubEn) || t.mission.sub;
  const emptyText = (isAr ? siteConfig.emptyCatalogAr : siteConfig.emptyCatalogEn) || t.catalog.empty;
  const footerAbout = (isAr ? siteConfig.footerAboutAr : siteConfig.footerAboutEn) || t.footer.about;
  const footerRights = (isAr ? siteConfig.footerRightsAr : siteConfig.footerRightsEn) || t.footer.rights;
  const customContactBody = isAr ? siteConfig.contactBodyAr : siteConfig.contactBodyEn;

  return (
    <div className="app-shell">
      <Header
        lang={lang}
        setLang={setLang}
        t={t}
        siteConfig={siteConfig}
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenPolicy={(type) => setPolicyType(type)}
      />

      <main>
        <HeroSlider lang={lang} t={t} siteConfig={siteConfig} />

        {/* حكايتنا */}
        {siteConfig.showStory !== false && (
          <section id="mission" className="mission-section">
            <div className="container">
              <p className="section-eyebrow">{storyTitle}</p>
              <blockquote className="mission-quote">“{storyText}”</blockquote>
              <p className="mission-sub" style={{ fontWeight: 700, color: 'var(--ink-strong)' }}>
                {storySub}
              </p>
            </div>
          </section>
        )}

        {/* المنتجات */}
        {siteConfig.showCatalog !== false && (
          <section id="catalog" className="section-block">
            <div className="container">
              {products.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '56px 20px',
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--bg-soft)',
                  }}
                >
                  <p style={{ color: 'var(--ink-muted)', fontSize: 15, marginBottom: 16 }}>{emptyText}</p>
                  <button type="button" className="btn-outline" onClick={openAdmin}>
                    {isAr ? 'إضافة منتجات من لوحة التحكم' : 'Add Products in Admin Panel'}
                  </button>
                </div>
              ) : (
                <div className="products-grid">
                  {products.map((product) => (
                    <article key={product.id} className="product-card">
                      <div className="product-thumb-wrap">
                        <img
                          src={product.image}
                          alt={isAr ? product.titleAr : product.titleEn}
                          onClick={() => setSelectedProduct(product)}
                          style={{ cursor: 'pointer' }}
                        />
                        {product.soldOut && (
                          <span className="product-badge sold-out">{t.catalog.soldOut}</span>
                        )}
                        {product.images && product.images.length > 1 && (
                          <span className="product-photos-badge">
                            1/{product.images.length}
                          </span>
                        )}
                        <div className="product-quick-actions">
                          {!product.soldOut && (
                            <button
                              type="button"
                              className="quick-btn"
                              onClick={() => {
                                handleAddToCart(product, product.sizes?.[1] || product.sizes?.[0]);
                                setIsCartOpen(true);
                              }}
                            >
                              {t.catalog.quickAdd}
                            </button>
                          )}
                          <button
                            type="button"
                            className="quick-btn"
                            onClick={() => setSelectedProduct(product)}
                          >
                            {t.catalog.quickView}
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="product-title"
                        style={{ textAlign: 'start' }}
                        onClick={() => setSelectedProduct(product)}
                      >
                        {isAr ? product.titleAr : product.titleEn}
                      </button>

                      <div className="product-price-row">
                        <span className="product-price-now">{formatPrice(product.price)}</span>
                      </div>
                      {product.colors && product.colors.length > 0 && (
                        <div className="product-color-dots" style={{ marginTop: 6 }}>
                          {product.colors.map((c, idx) => (
                            <span
                              key={`${c.hex}-${idx}`}
                              className="product-color-dot"
                              style={{ backgroundColor: c.hex }}
                              title={isAr ? c.nameAr : c.nameEn}
                            />
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Footer */}
      {siteConfig.showFooter !== false && (
        <footer className="site-footer">
          <div className="container">
            <div style={{ marginBottom: 32 }}>
              <div className="brand-logo" style={{ marginBottom: 12 }}>
                <span>{brandEn}</span>
                {brandAr && <span className="brand-logo-ar">{brandAr}</span>}
              </div>
              <p style={{ color: 'var(--ink-muted)', fontSize: 13.5, maxWidth: 420 }}>{footerAbout}</p>
            </div>

            <div className="footer-bottom">
              <span>{footerRights}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <span>{storySub}</span>
                <button
                  type="button"
                  onClick={openAdmin}
                  style={{ color: 'var(--ink-muted)', fontSize: 12, textDecoration: 'underline' }}
                >
                  {isAr ? 'لوحة التحكم' : 'Admin'}
                </button>
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Floating Cart Button */}
      {siteConfig.showCart !== false && (
        <button
          type="button"
          className={`mobile-floating-cart ${cartCount > 0 ? 'has-items' : ''}`}
          onClick={() => setIsCartOpen(true)}
          aria-label={t.nav.cart}
        >
          <ShoppingBag size={18} />
          <span>{t.nav.cart}</span>
          <span className="mobile-floating-cart-badge">{cartCount}</span>
        </button>
      )}

      {/* Modals & Drawers */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveItem}
        lang={lang}
        t={t}
        formatPrice={formatPrice}
        promoCodes={publicSettings.promoCodes || []}
        appliedPromo={appliedPromo}
        onApplyPromo={setAppliedPromo}
        onProceedCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        items={cart}
        appliedPromo={appliedPromo}
        publicSettings={publicSettings}
        lang={lang}
        t={t}
        formatPrice={formatPrice}
        onOrderComplete={handleOrderComplete}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        products={products}
        lang={lang}
        t={t}
        formatPrice={formatPrice}
        onSelectProduct={(prod) => setSelectedProduct(prod)}
      />

      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        lang={lang}
        t={t}
        formatPrice={formatPrice}
        onAddToCart={(prod, size, color) => {
          handleAddToCart(prod, size, color);
        }}
        onOpenSizeChart={() => setIsSizeChartOpen(true)}
      />

      <SizeChartModal isOpen={isSizeChartOpen} onClose={() => setIsSizeChartOpen(false)} t={t} />

      <PolicyModal
        policyType={policyType}
        onClose={() => setPolicyType(null)}
        t={t}
        customContactBody={customContactBody}
      />
    </div>
  );
}
