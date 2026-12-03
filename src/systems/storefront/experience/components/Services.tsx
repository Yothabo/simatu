import useStorefront from '../../core/hooks/useStorefront.ts';

export default function Services() {
  const {
    collections,
    categoryOrder,
    name: storeName,
    collectionsClassName,
  } = useStorefront();

  const orderedCollections = [...collections].sort((a, b) => {
    const aIndex = a.productCategory ? categoryOrder.indexOf(a.productCategory) : -1;
    const bIndex = b.productCategory ? categoryOrder.indexOf(b.productCategory) : -1;
    const ai = aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex;
    const bi = bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex;
    return ai - bi;
  });

  return (
    <section
      id="services"
      className={`storefront-collections w-full ${collectionsClassName ?? ''}`}
      aria-label={`${storeName} services`}
    >
      {orderedCollections.map((collection) => {
        const inverse = collection.textTone === 'inverse';
        const collectionBackground = inverse
          ? 'bg-[var(--sf-inverse-background)]'
          : 'bg-[var(--sf-background)]';
        const accentToken = collection.accentRole === 'secondary'
          ? 'var(--sf-accent-secondary)'
          : collection.accentRole === 'tertiary'
            ? 'var(--sf-accent-tertiary)'
            : 'var(--sf-accent)';

        return (
          <div
            key={collection.id}
            id={collection.id}
            className={`flex w-full flex-col ${collection.variantClassName
              ? `storefront-collection-section storefront-collection-section--${collection.variantClassName}`
              : ''}`}
          >
            <div
              className={`relative grid min-h-[100svh] w-full grid-rows-[auto_1fr_auto] overflow-hidden ${collectionBackground} px-6 py-12 sm:px-12 lg:px-20 lg:py-16 ${inverse
                ? 'text-[var(--sf-inverse-text)]'
                : 'text-[var(--sf-text)]'} ${collection.variantClassName
                ? `storefront-collection-panel storefront-collection-panel--${collection.variantClassName}`
                : ''}`}
            >
              {collection.eyebrow && (
                <div className="relative z-20 flex h-8 w-full items-center justify-center text-center sm:h-auto">
                  <h2 className="whitespace-nowrap font-heading text-sm font-medium uppercase tracking-[0.2em] sm:text-2xl">
                    {collection.eyebrow}
                  </h2>
                </div>
              )}

              <div className="relative flex h-full w-full items-center justify-center">
                {collection.hasWatermark && (
                  <div
                    className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
                    style={{ height: '45vh', margin: 'auto' }}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      style={{ display: 'block', width: '100%', height: '100%' }}
                    >
                      <text
                        x="50"
                        y="50%"
                        dominantBaseline="middle"
                        textAnchor="middle"
                        textLength="100"
                        lengthAdjust="spacingAndGlyphs"
                        style={{
                          fontFamily: 'var(--sf-font-display)',
                          fontWeight: 400,
                          fill: accentToken,
                        }}
                        fontSize="100"
                      >
                        {collection.title}
                      </text>
                    </svg>
                  </div>
                )}

                {collection.decorativeWordmark && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-20 z-20 w-full min-w-0 sm:bottom-32">
                    <span className="whitespace-nowrap font-accent text-[clamp(80px,12vw,160px)] font-normal leading-[0.7] tracking-normal text-[var(--sf-text)]">
                      {storeName.toLowerCase()}
                    </span>
                  </div>
                )}

                {collection.imageSrc && (
                  <img
                    src={collection.imageSrc}
                    alt={`${collection.title} collection`}
                    className="storefront-collection-image pointer-events-none absolute bottom-[15%] right-0 z-40 h-[35vh] w-auto object-contain object-right-bottom drop-shadow-2xl sm:bottom-[20%]"
                  />
                )}
              </div>

              <div className="relative z-20 flex w-full pt-4">
                <div className="max-w-[420px]">
                  <p className="font-heading text-lg leading-[1.6]">
                    {collection.description}
                  </p>
                </div>
              </div>
            </div>

            {collection.productCategory && collection.collectionTitle && (
              <div
                className={`w-full ${collectionBackground} px-6 py-14 sm:px-12 lg:px-20 ${collection.variantClassName
                  ? `storefront-collection-carousel storefront-collection-carousel--${collection.variantClassName}`
                  : ''}`}
              >
                <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5">
                  <p className="font-heading text-xs font-semibold uppercase tracking-[0.2em] text-[var(--sf-accent)]">
                    Provider services
                  </p>
                  <h3
                    className={`font-heading text-3xl italic ${inverse
                      ? 'text-[var(--sf-inverse-text)]'
                      : 'text-[var(--sf-text)]'}`}
                  >
                    {collection.collectionTitle}
                  </h3>
                  <p
                    className={`max-w-xl font-heading text-base leading-relaxed ${inverse
                      ? 'text-[var(--sf-inverse-text-muted)]'
                      : 'text-[var(--sf-text-muted)]'}`}
                  >
                    {storeName} is preparing its service catalogue. Published services, details and booking options will appear here.
                  </p>
                  <span
                    className={`w-fit border px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] ${inverse
                      ? 'border-[var(--sf-inverse-border)] text-[var(--sf-inverse-text)]'
                      : 'border-[var(--sf-border)] text-[var(--sf-text)]'}`}
                  >
                    Service catalogue coming soon
                  </span>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
