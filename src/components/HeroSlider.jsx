import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export default function HeroSlider({ lang, t, siteConfig = {} }) {
  if (siteConfig.showHero === false) return null;

  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const kicker = (isAr ? siteConfig.heroKickerAr : siteConfig.heroKickerEn) || t.hero.kicker;
  const title = (isAr ? siteConfig.heroTitleAr : siteConfig.heroTitleEn) || t.hero.title;
  const shopBtn = (isAr ? siteConfig.heroBtnShopAr : siteConfig.heroBtnShopEn) || t.nav.drops;
  const storyBtn = (isAr ? siteConfig.heroBtnStoryAr : siteConfig.heroBtnStoryEn) || t.hero.cta;
  const hasImage = Boolean(siteConfig.showHeroImage && siteConfig.heroImage);

  const scrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      id="hero"
      className="hero-section"
      style={{
        backgroundColor: siteConfig.heroBgColor || '#161616',
        ...(hasImage ? {} : { height: 'auto', minHeight: 360 }),
      }}
    >
      <div className="hero-slide active" style={hasImage ? {} : { position: 'relative' }}>
        {hasImage && (
          <>
            <img src={siteConfig.heroImage} alt={title} />
            <div className="hero-scrim" />
          </>
        )}
        <div
          className="container hero-content"
          style={hasImage ? {} : { paddingTop: 96, paddingBottom: 72 }}
        >
          <p className="hero-kicker">{kicker}</p>
          <h1 className="hero-title">{title}</h1>
          <div className="hero-actions">
            {siteConfig.showCatalog !== false && (
              <button type="button" className="btn-primary light" onClick={() => scrollTo('catalog')}>
                <span>{shopBtn}</span>
                <ArrowIcon size={16} />
              </button>
            )}
            {siteConfig.showStory !== false && (
              <button
                type="button"
                className="btn-outline"
                style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.65)' }}
                onClick={() => scrollTo('mission')}
              >
                {storyBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
