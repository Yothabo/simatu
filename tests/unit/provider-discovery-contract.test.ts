import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('service provider discovery API contract', () => {
  it('validates category, subcategory, delivery, time and coarse-location filters', () => {
    const source = read('../../server/functions/provider-discovery.mjs');
    expect(source).toContain('categorySlug');
    expect(source).toContain('subcategorySlug');
    expect(source).toContain('deliveryMode');
    expect(source).toContain('requestedAt');
    expect(source).toContain('windowEnd');
    expect(source).toContain('latitude');
    expect(source).toContain('longitude');
    expect(source).toContain('radiusKm');
    expect(source).toContain('radiusKm requires latitude and longitude');
  });

  it('enforces discovery visibility and projects independent workflow capabilities', () => {
    const source = read('../../server/functions/provider-discovery.mjs');
    expect(source).toContain('category.discovery_visible IS TRUE');
    expect(source).toContain('subcategory.discovery_visible IS TRUE');
    expect(source).toContain('AS booking_request_enabled');
    expect(source).toContain('AS waitlist_enabled');
    expect(source).toContain('AS negotiation_enabled');
    expect(source).toContain('category.service_publishing_enabled IS TRUE');
    expect(source).not.toContain('category.booking_request_enabled IS TRUE');
    expect(source).toContain('subcategory.service_publishing_enabled IS TRUE');
    expect(source).not.toContain('subcategory.booking_request_enabled IS TRUE');
    expect(source).toContain("participation.participation_status = 'approved'");
    expect(source).toContain("profile.profile_status = 'published'");
    expect(source).toContain('public.providers p');
    expect(source).toContain('public.provider_profiles profile');
    expect(source).toContain('public.provider_service_taxonomy_categories participation');
    expect(source).not.toContain('public.stores');
    expect(source).not.toContain('public.store_provider_profiles');
    expect(source).not.toContain('public.store_marketplace_categories');
    expect(source).toContain("s.status = 'published'");
  });

  it('does not project private contacts, internal notes or negotiation limits', () => {
    const source = read('../../server/functions/provider-discovery.mjs');
    expect(source).not.toMatch(/public_contact_email|public_contact_phone|contact_email|contact_phone|private_reason|internal_note|price_floor|budget_ceiling/i);
    expect(source).toContain('average_rating');
    expect(source).toContain('rating_count');
    expect(source).toContain('provider_experience_state');
  });

  it('does not invent availability slots or distance and documents unverified schedules', () => {
    const source = read('../../server/functions/provider-discovery.mjs');
    expect(source).toContain('NULL::timestamptz AS soonest_suitable_slot');
    expect(source).toContain('NULL::numeric AS distance_km');
    expect(source).toContain('schedule_configured_unverified');
    expect(source).toContain('not_calculated');
    expect(source).toContain('deterministic_daily_rotation');
  });

  it('serves tiles only from the canonical service taxonomy', () => {
    const source = read('../../server/functions/marketplace-discovery-tiles.mjs');
    expect(source).toContain('public.service_taxonomy_categories');
    expect(source).toContain('visible_subcategory_slugs');
    expect(source).toContain('subcategory.discovery_visible IS TRUE');
    expect(source).toContain('c.discovery_visible IS TRUE');
    expect(source).toContain('subcategory.discovery_visible IS TRUE');
    expect(source).not.toContain('public.marketplace_categories');
    expect(source).not.toContain('public.marketplace_discovery_tiles');
  });

  it('exposes only allowlisted admin capability fields', () => {
    const source = read('../../server/functions/admin-marketplace-taxonomy.mjs');
    for (const field of ['discovery_visible', 'provider_onboarding_enabled', 'service_publishing_enabled', 'booking_request_enabled', 'waitlist_enabled', 'negotiation_enabled']) {
      expect(source).toContain(field);
    }
    expect(source).toContain("['service_category', 'service_subcategory'].includes(body?.type)");
    expect(source).toContain("body.type === 'service_category' ? 'service_taxonomy_categories' : 'service_taxonomy_subcategories'");
    expect(source).toContain("admin.role !== 'super_admin'");
  });
});
