# DiscoveryPageShell states

- **Default:** renders the category-standard 45dvh full-width hero, image fade, floating page toolbar, title and scrollable canvas surface.
- **With subcategories:** renders the global SubcategoryCarousel at the category-standard bottom position. Empty tracks are only rendered when `showEmptyTrack` is explicitly enabled.
- **With actions:** passes actions to the shared PageToolbar; the shell does not implement action state.
- **Long content:** the page shell owns vertical scrolling; the hero remains in normal flow and scrolls with the content.
- **Reduced motion:** shell transitions are disabled by its reduced-motion media rule.
- **Accessibility:** requires a meaningful page title; decorative image fades are hidden from assistive technology; the image alt text is supplied by the caller.
