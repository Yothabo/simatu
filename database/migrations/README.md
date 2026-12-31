# Database foundation

The active database foundation supports the Moodboard taxonomy and media plus the platform Super Admin security boundary.

Retained schema objects:

- `public.moodboard_categories`
- `public.moodboard_subcategories`
- `public.moodboard_content_media`
- `public.admins`
- `public.admin_sessions`
- `public.admin_activity_log`

The retained SQL files define the Moodboard and platform administrator foundation. They are not a complete reconstruction of the previous application database.

Moodboard media is stored separately in the `moodboard-media` bucket. Browser clients may read published taxonomy; writes and media metadata management remain behind the authenticated Super Admin API.
