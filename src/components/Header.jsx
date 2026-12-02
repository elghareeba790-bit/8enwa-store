import React, { useState } from 'react';
import { Menu, Search, ShoppingBag, X } from 'lucide-react';

export default function Header({ lang, setLang, t, siteConfig = {}, cartCount, onOpenCart, onOpenSearch, onOpenPolicy }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAr = lang === 'ar';

  const brandEn = siteConfig.brandNameEn || '8ENWA';
  const brandAr = siteConfig.brandNameAr || 'غنوة';
  const navHome = (isAr ? siteConfig.navHomeAr : siteConfig.navHomeEn) || t.nav.home;
  const navShop = (isAr ? siteConfig.navShopAr : siteConfig.navShopEn) || t.nav.drops;
  const navStory = (isAr ? siteConfig.navStoryAr : siteConfig.navStoryEn) || t.nav.mission;
  const navContact = (isAr ? siteConfig.navContactAr : siteConfig.navContactEn) || t.nav.contact;

  const toggleLang = () => setLang(isAr ? 'en' : 'ar');

  const scrollToSection = (id) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <nav aria-label="Primary Navigation">
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>

            <ul className="nav-links">
              <li>
                <button type="button" className="nav-link" onClick={() => scrollToSection('hero')}>
                  {navHome}
                </button>
              </li>
              {siteConfig.showCatalog !== false && (
                <li>
                  <button type="button" className="nav-link" onClick={() => scrollToSection('catalog')}>
                    {navShop}
                  </button>
                </li>
              )}
              {siteConfig.showStory !== false && (
                <li>
                  <button type="button" className="nav-link" onClick={() => scrollToSection('mission')}>
                    {navStory}
                  </button>
                </li>
              )}
              <li>
                <button type="button" className="nav-link" onClick={() => onOpenPolicy('contact')}>
                  {navContact}
                </button>
              </li>
            </ul>
          </nav>

          <a href="#hero" className="brand-logo" onClick={(e) => { e.preventDefault(); scrollToSection('hero'); }}>
            <span>{brandEn}</span>
            {brandAr && <span className="brand-logo-ar">{brandAr}</span>}
          </a>

          <div className="header-actions">
            {siteConfig.showLangToggle !== false && (
              <button type="button" className="lang-pill" onClick={toggleLang}>
                {isAr ? 'EN' : 'عربي'}
              </button>
            )}

            {siteConfig.showSearch !== false && (
              <button type="button" className="icon-btn" onClick={onOpenSearch} aria-label={t.nav.search}>
                <Search size={18} />
              </button>
            )}

            {siteConfig.showCart !== false && (
              <button type="button" className="icon-btn" onClick={onOpenCart} aria-label={t.nav.cart}>
                <ShoppingBag size={18} />
                <span className="cart-badge">{cartCount}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {mobileOpen && (
        <>
          <div className="backdrop" onClick={() => setMobileOpen(false)} />
          <aside className="drawer" style={{ insetInlineEnd: 'auto', insetInlineStart: 0 }}>
            <div className="drawer-header">
              <span className="brand-logo" style={{ fontSize: 18 }}>
                {brandEn} {brandAr && <span className="brand-logo-ar">{brandAr}</span>}
              </span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {[
                { label: navHome, action: () => scrollToSection('hero') },
                ...(siteConfig.showCatalog !== false ? [{ label: navShop, action: () => scrollToSection('catalog') }] : []),
                ...(siteConfig.showStory !== false ? [{ label: navStory, action: () => scrollToSection('mission') }] : []),
                {
                  label: navContact,
                  action: () => {
                    setMobileOpen(false);
                    onOpenPolicy('contact');
                  },
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  style={{
                    textAlign: 'start',
                    fontSize: 18,
                    fontWeight: 700,
                    paddingBottom: 12,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
