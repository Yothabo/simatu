# Database foundation

The active database foundation supports the Moodboard taxonomy and media plus the platform Super Admin security boundary.

Retained schema objects:

- `public.moodboard_categories`
- `public.moodboard_subcategories`
- `public.moodboard_content_media`
- `public.admins`
- `public.admin_sessions`
- `public.admin_activity_log`

The application repository no longer carries the retired commerce, storefront, inventory, supplier, product, checkout, or historical service-marketplace migration catalogue. The retained SQL files are the current Moodboard and administrator foundation controls; they are not a complete reconstruction of the former application database.

Moodboard media is stored separately in the `moodboard-media` bucket. Browser clients may read published taxonomy; writes and media metadata management remain behind the authenticated Super Admin API.
