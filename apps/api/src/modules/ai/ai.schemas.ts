/**
 * OpenAI strict-mode JSON Schemas. These mirror the Zod validators in
 * @quotemate/shared-schemas (ai.ts) — the Zod schema is the runtime check
 * that runs *after* the model responds; this is the structured-output
 * contract sent *to* the model.
 *
 * Keep these two in sync. Strict mode requires:
 *   - `type` on every property
 *   - `additionalProperties: false` on every object
 *   - `required` to list every property of every object (use `null` for optional)
 */

export const QUOTATION_DRAFT_SCHEMA = {
  name: 'QuotationDraft',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      clientHint: {
        type: 'object',
        additionalProperties: false,
        properties: {
          name: { type: ['string', 'null'] },
          email: { type: ['string', 'null'] },
        },
        required: ['name', 'email'],
      },
      currency: { type: 'string', minLength: 3, maxLength: 3 },
      notes: { type: ['string', 'null'] },
      termsConditions: { type: ['string', 'null'] },
      validityDays: { type: 'integer', minimum: 1, maximum: 365 },
      items: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            name: { type: 'string', minLength: 1 },
            description: { type: ['string', 'null'] },
            quantity: { type: 'number', exclusiveMinimum: 0 },
            unitPrice: { type: 'number', minimum: 0 },
            discountPct: { type: 'number', minimum: 0, maximum: 100 },
            taxRatePct: { type: 'number', minimum: 0, maximum: 100 },
          },
          required: [
            'name',
            'description',
            'quantity',
            'unitPrice',
            'discountPct',
            'taxRatePct',
          ],
        },
      },
    },
    required: ['clientHint', 'currency', 'notes', 'termsConditions', 'validityDays', 'items'],
  },
};

export const PRODUCT_SUGGESTIONS_SCHEMA = {
  name: 'ProductSuggestions',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            productId: { type: ['string', 'null'] },
            name: { type: 'string' },
            quantity: { type: 'number', exclusiveMinimum: 0 },
            reason: { type: ['string', 'null'] },
          },
          required: ['productId', 'name', 'quantity', 'reason'],
        },
      },
    },
    required: ['suggestions'],
  },
};

export const AUTOFILL_CLIENT_SCHEMA = {
  name: 'AutofillClient',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      name: { type: 'string' },
      email: { type: ['string', 'null'] },
      phone: { type: ['string', 'null'] },
      taxId: { type: ['string', 'null'] },
      addressLine1: { type: ['string', 'null'] },
      city: { type: ['string', 'null'] },
      state: { type: ['string', 'null'] },
      postalCode: { type: ['string', 'null'] },
      country: { type: ['string', 'null'] },
    },
    required: [
      'name',
      'email',
      'phone',
      'taxId',
      'addressLine1',
      'city',
      'state',
      'postalCode',
      'country',
    ],
  },
};

export const AUTOFILL_PRODUCT_SCHEMA = {
  name: 'AutofillProduct',
  schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      name: { type: 'string' },
      sku: { type: ['string', 'null'] },
      description: { type: ['string', 'null'] },
      unit: { type: ['string', 'null'] },
      unitPrice: { type: ['string', 'null'] },
      currency: { type: ['string', 'null'] },
      category: { type: ['string', 'null'] },
    },
    required: ['name', 'sku', 'description', 'unit', 'unitPrice', 'currency', 'category'],
  },
};
