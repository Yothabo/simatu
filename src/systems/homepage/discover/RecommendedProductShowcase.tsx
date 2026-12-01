import React, { useCallback, useEffect, useRef, useState } from 'react';

export type RecommendedItem = { name: string; price: number; image: string; description?: string; brand?: string };
type Props = { products: RecommendedItem[] };

const CSS = [
'.simatu-recommended-showcase{position:relative;min-height:370px;height:min(64vw,540px);max-height:540px;overflow:hidden;background:#111;color:#f4f1ec;border-radius:12px;isolation:isolate}',
'.sr-product-deck{position:absolute;inset:0}',
'.sr-product-card{position:absolute;top:67%;left:-25%;width:clamp(178px,42vw,220px);height:auto;aspect-ratio:1/1;overflow:hidden;border:0;padding:0;background:#222;border-radius:12px;transition:left 720ms cubic-bezier(.22,1,.36,1),top 720ms cubic-bezier(.22,1,.36,1),width 720ms cubic-bezier(.22,1,.36,1),height 720ms cubic-bezier(.22,1,.36,1);cursor:pointer}',
'.sr-product-card img{width:100%;height:100%;display:block;object-fit:cover;transition:filter 240ms ease,opacity 360ms ease}',
'.sr-product-card:hover img{filter:brightness(.92)}',
'.sr-product-card.hero{top:13%;left:5%;width:36%;height:72%;aspect-ratio:auto;z-index:4;pointer-events:none}',
'.sr-product-card.thumb-0{left:45%;z-index:3}.sr-product-card.thumb-1{left:66%;z-index:2}.sr-product-card.thumb-2{left:87%;z-index:1}.sr-product-card.thumb-3{left:108%;z-index:1}',
'.sr-product-copy{position:absolute;z-index:5;top:13%;bottom:43%;left:48%;width:36%;display:flex;flex-direction:column;gap:12px;align-items:flex-start}',
'.sr-product-copy h3{margin:0;font-size:clamp(22px,3.3vw,42px);line-height:1.04;letter-spacing:-.04em;font-weight:650}',
'.sr-product-copy p{margin:0;max-width:28ch;color:#bbb;font-size:clamp(12px,1.2vw,15px);line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
'.sr-product-copy strong{margin-top:auto;font-size:clamp(15px,1.5vw,19px);font-weight:600}',
'.sr-product-meta{position:absolute;top:calc(100% + 8px);left:0;width:100%;opacity:0;display:grid;gap:3px;text-align:left;transition:opacity 180ms ease}',
'.sr-product-card:hover .sr-product-meta,.sr-product-card:focus-visible .sr-product-meta{opacity:1}',
'.sr-product-meta b{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sr-product-meta small{font-size:10px;color:#aaa}',
'@media(max-width:600px){.simatu-recommended-showcase{height:520px;min-height:480px}.sr-product-card.hero{top:17%;left:6%;width:49%;height:46%}.sr-product-copy{top:17%;bottom:40%;left:60%;width:34%;gap:8px}.sr-product-copy h3{font-size:clamp(17px,5vw,25px)}.sr-product-copy p{font-size:11px;line-height:1.4}.sr-product-copy strong{font-size:13px}.sr-product-card{top:71%;width:25%;height:18%;aspect-ratio:auto}.sr-product-card.thumb-0{left:6%}.sr-product-card.thumb-1{left:34%}.sr-product-card.thumb-2{left:62%}.sr-product-card.thumb-3{left:90%}}',
'@media(prefers-reduced-motion:reduce){.sr-product-card{transition-duration:1ms!important}}'
].join('\n');

export default function RecommendedProductShowcase({ products }: Props) {
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const pauseUntil = useRef(0);
  const transitioning = useRef(false);

  const activate = useCallback((index: number, fromUser = false) => {
    if (index === activeRef.current || transitioning.current || products.length < 2) return;
    if (fromUser) pauseUntil.current = Date.now() + 5200;
    transitioning.current = true;
    activeRef.current = index;
    setActive(index);
    window.setTimeout(() => { transitioning.current = false; }, 720);
  }, [products.length]);

  useEffect(() => {
    if (products.length < 2) return;
    const timer = window.setInterval(() => {
      if (Date.now() < pauseUntil.current || transitioning.current) return;
      activate((activeRef.current + 1) % products.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [activate, products.length]);

  if (!products.length) return null;
  const current = products[active] || products[0];
  const slot = (index: number) => {
    const distance = (active - index + products.length) % products.length;
    return distance === 0 ? 'hero' : 'thumb thumb-' + Math.min(distance - 1, 3);
  };

  return <section className="simatu-recommended-showcase" aria-label="Recommended products">
    <style>{CSS}</style>
    <div className="sr-product-deck" aria-label="Select recommended product">
      {products.map((product, index) => {
        const position = slot(index);
        const thumb = position.startsWith('thumb');
        return <button key={index} className={'sr-product-card ' + position} type="button" onClick={() => thumb && activate(index, true)} tabIndex={thumb ? 0 : -1} aria-hidden={!thumb} aria-label={thumb ? 'Feature ' + product.name : undefined}>
          <img src={'https://images.unsplash.com/' + product.image + '?auto=format&fit=crop&w=900&q=85'} alt="" loading="lazy" />
          {thumb && <span className="sr-product-meta"><b>{product.name}</b><small>R {product.price.toFixed(2)}</small></span>}
        </button>;
      })}
    </div>
    <div className="sr-product-copy" key={active} aria-live="polite">
      <h3>{current.name}</h3>
      {current.description && <p>{current.description}</p>}
      <strong>R {current.price.toFixed(2)}</strong>
    </div>
  </section>;
}
