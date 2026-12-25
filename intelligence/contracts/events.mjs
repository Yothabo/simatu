export const INTELLIGENCE_EVENT_TYPES = Object.freeze([
  'discovery.category_viewed',
  'discovery.subcategory_viewed',
  'catalogue.product_viewed',
  'catalogue.service_viewed',
  'cart.item_added',
  'cart.item_removed',
  'checkout.started',
  'checkout.abandoned',
  'order.created',
  'order.paid',
  'order.cancelled',
  'inventory.availability_changed',
]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SOURCE = /^[a-z0-9][a-z0-9-]{1,63}$/;
const OFFERING_TYPES = new Set(['product', 'service']);
const AVAILABILITY_STATES = new Set(['available', 'unavailable', 'low_stock', 'backordered']);
const ORDER_STATES = new Set(['pending', 'paid', 'cancelled', 'refunded', 'partially_refunded']);

const payloadRules = Object.freeze({
  'discovery.category_viewed': { required: ['category_slug'], optional: ['subcategory_slug'] },
  'discovery.subcategory_viewed': { required: ['category_slug', 'subcategory_slug'], optional: [] },
  'catalogue.product_viewed': { required: ['product_id'], optional: [] },
  'catalogue.service_viewed': { required: ['service_id'], optional: [] },
  'cart.item_added': { required: ['cart_id', 'offering_type', 'offering_id', 'quantity'], optional: ['variant_id'] },
  'cart.item_removed': { required: ['cart_id', 'offering_type', 'offering_id', 'quantity'], optional: ['variant_id'] },
  'checkout.started': { required: ['checkout_id', 'line_count'], optional: [] },
  'checkout.abandoned': { required: ['checkout_id', 'line_count'], optional: [] },
  'order.created': { required: ['order_id', 'order_status'], optional: [] },
  'order.paid': { required: ['order_id', 'order_status'], optional: [] },
  'order.cancelled': { required: ['order_id', 'order_status'], optional: [] },
  'inventory.availability_changed': { required: ['offering_type', 'offering_id', 'availability_state'], optional: ['variant_id'] },
});

const validators = Object.freeze({
  category_slug: value => typeof value === 'string' && SLUG.test(value),
  subcategory_slug: value => typeof value === 'string' && SLUG.test(value),
  product_id: value => typeof value === 'string' && UUID.test(value),
  service_id: value => typeof value === 'string' && UUID.test(value),
  cart_id: value => typeof value === 'string' && UUID.test(value),
  checkout_id: value => typeof value === 'string' && UUID.test(value),
  order_id: value => typeof value === 'string' && UUID.test(value),
  offering_id: value => typeof value === 'string' && UUID.test(value),
  variant_id: value => typeof value === 'string' && UUID.test(value),
  offering_type: value => OFFERING_TYPES.has(value),
  availability_state: value => AVAILABILITY_STATES.has(value),
  order_status: value => ORDER_STATES.has(value),
  quantity: value => Number.isInteger(value) && value > 0 && value <= 1000,
  line_count: value => Number.isInteger(value) && value >= 0 && value <= 500,
});

const ENVELOPE_KEYS = new Set([
  'event_id', 'event_type', 'schema_version', 'occurred_at',
  'source', 'correlation_id', 'session_key', 'payload',
]);

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validatePayload(eventType, payload) {
  const rules = payloadRules[eventType];
  if (!isObject(payload)) return 'Event payload must be an object.';
  const allowed = new Set([...rules.required, ...rules.optional]);
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) return 'Unsupported payload field: ' + key + '.';
    if (!validators[key] || !validators[key](payload[key])) return 'Invalid payload field: ' + key + '.';
  }
  for (const key of rules.required) {
    if (!Object.hasOwn(payload, key)) return 'Missing required payload field: ' + key + '.';
  }
  return null;
}

export function validateIntelligenceEvent(event) {
  if (!isObject(event)) return 'Event must be an object.';
  for (const key of Object.keys(event)) {
    if (!ENVELOPE_KEYS.has(key)) return 'Unsupported event envelope field: ' + key + '.';
  }
  if (typeof event.event_id !== 'string' || !UUID.test(event.event_id)) return 'Invalid event_id.';
  if (!INTELLIGENCE_EVENT_TYPES.includes(event.event_type)) return 'Unsupported event_type.';
  if (event.schema_version !== 1) return 'Unsupported schema_version.';
  if (typeof event.occurred_at !== 'string' || !event.occurred_at.endsWith('Z') || !Number.isFinite(Date.parse(event.occurred_at))) {
    return 'occurred_at must be a valid UTC timestamp.';
  }
  if (typeof event.source !== 'string' || !SOURCE.test(event.source)) return 'Invalid event source.';
  if (typeof event.correlation_id !== 'string' || !UUID.test(event.correlation_id)) return 'Invalid correlation_id.';
  if (event.session_key !== undefined && (typeof event.session_key !== 'string' || !UUID.test(event.session_key))) {
    return 'session_key must be an opaque UUID.';
  }
  const payloadError = validatePayload(event.event_type, event.payload);
  if (payloadError) return payloadError;
  if (event.event_type === 'order.created' && event.payload.order_status !== 'pending') return 'order.created requires pending status.';
  if (event.event_type === 'order.paid' && event.payload.order_status !== 'paid') return 'order.paid requires paid status.';
  if (event.event_type === 'order.cancelled' && event.payload.order_status !== 'cancelled') return 'order.cancelled requires cancelled status.';
  return null;
}

export function validateIntelligenceBatch(events, expectedSource) {
  if (!Array.isArray(events) || events.length < 1 || events.length > 50) {
    return { valid: false, error: 'A batch must contain between 1 and 50 events.' };
  }
  for (let index = 0; index < events.length; index += 1) {
    const error = validateIntelligenceEvent(events[index]);
    if (error) return { valid: false, error: 'Event ' + (index + 1) + ': ' + error };
    if (events[index].source !== expectedSource) {
      return { valid: false, error: 'Event source does not match the authenticated source.' };
    }
  }
  return { valid: true, events };
}
