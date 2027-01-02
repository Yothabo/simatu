# SubcategoryCarousel states

## Default
- Renders the shared horizontal track with the supplied subcategory items.
- Uses central Simatu semantic color, typography, sizing, radius, spacing and elevation tokens.
- Supports horizontal touch, trackpad and pointer scrolling.

## Selected
- The selected item exposes `aria-pressed="true"`.
- Selected styling uses the shared text/canvas semantic tokens.

## Focus-visible
- Keyboard focus uses the central focus token and a visible offset outline.

## Empty
- With no items and `showEmptyTrack={false}`, the track contains no visible item.
- With no items and `showEmptyTrack={true}`, the component renders a non-interactive, aria-hidden rail marker. It contains no label, selection, or fabricated service data. This keeps an empty provider carousel visibly present until real subcategories are available.

## Motion and reduced motion
- Item stretch feedback is driven by the consumer's optional `onScroll` handler.
- The component disables its own item transitions when `prefers-reduced-motion: reduce` is active.

## Accessibility
- The root group has an accessible name through `ariaLabel`.
- Items are native buttons with selected state exposed through `aria-pressed`.
- The empty rail marker is hidden from assistive technology.
