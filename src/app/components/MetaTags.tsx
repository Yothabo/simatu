interface MetaTagsProps {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
}

export default function MetaTags({
  title = 'Simatu Marketplace | Discover. Connect. Grow.',
  description = 'Discover products, businesses and opportunities across the Simatu marketplace.',
  image = '/simatu.png',
  url = typeof window !== 'undefined' ? window.location.href : '/',
}: MetaTagsProps) {
  const pageTitle = title;
  const pageDescription = description;

  return (
    <>
      <title>{pageTitle}</title>
      <meta name="description" content={pageDescription} />
      <meta name="keywords" content="Simatu, marketplace, products, businesses, South Africa" />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={url} />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDescription} />
      <meta property="og:image" content={image} />
      <meta property="og:site_name" content="Simatu Marketplace" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={url} />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDescription} />
      <meta name="twitter:image" content={image} />
      <link rel="canonical" href={url} />
    </>
  );
}
