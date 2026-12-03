import useStorefront from '../../core/hooks/useStorefront.ts';

export default function Hero() {
  const { name: storeName, primaryAccent, hero } = useStorefront();

  if (hero.variant === 'campaign') {
    return (
      <section
        id="home"
        aria-label={`${storeName} home`}
        className={`storefront-hero ${hero.className ?? ''}`}
      >
        <div className="storefront-campaign-wrap">
          <div className="storefront-campaign">
            <span className="storefront-campaign__wordmark" aria-label={hero.wordmark}>
              {hero.wordmark}
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="home"
      aria-label={`${storeName} home`}
      className="storefront-hero relative flex w-full select-none flex-col bg-[var(--sf-background)] pt-16 pb-12"
    >
      <div className="relative isolate flex min-h-[45vh] w-full items-center justify-center overflow-hidden px-6">
        <div className="storefront-wordmark storefront-hero__wordmark relative z-10 w-full max-w-none">
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            style={{ display: 'block', width: '100%', height: '25vh', background: 'transparent' }}
          >
            <text
              x="50"
              y="50%"
              dominantBaseline="middle"
              textAnchor="middle"
              textLength="100"
              lengthAdjust="spacingAndGlyphs"
              style={{ fontFamily: 'var(--sf-font-display)', fontWeight: 400, fill: primaryAccent }}
              fontSize="100"
            >
              {hero.wordmark.toLowerCase()}
            </text>
          </svg>
        </div>
      </div>
      <div className="mx-auto w-full max-w-[760px] px-6 text-center">
        <p className="font-heading text-lg leading-relaxed text-[var(--sf-text-muted)]">
          {hero.description}
        </p>
        <p className="mt-3 font-heading text-sm uppercase tracking-[0.18em] text-[var(--sf-accent)]">
          Discover our services
        </p>
      </div>
    </section>
  );
}
