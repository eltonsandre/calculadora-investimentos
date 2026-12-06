const TAXPAYER_PF_RESIDENT_BR = 'INDIVIDUAL_RESIDENT_BR';

const INCOME_TAX_PROFILE_MAP = Object.freeze({
  REGRESSIVE_FIXED_INCOME: 'REGRESSIVE_FIXED_INCOME',
  EXEMPT_INDIVIDUAL_RESIDENT_BR: 'EXEMPT'
});

const IOF_PROFILE_MAP = Object.freeze({
  REGRESSIVE_FIXED_INCOME: 'REGRESSIVE_FIXED_INCOME',
  ZERO_RATE_ART_32_PARAGRAPH_2_ITEM_V: 'ZERO_RATE',
  NOT_APPLICABLE_TO_STANDARD_SAVINGS_DEPOSIT: 'NOT_APPLICABLE'
});

export class TaxProfileResolutionError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'TaxProfileResolutionError';
    this.code = code;
  }
}

/**
 * Resolves the independent IR and IOF profiles for one product.
 * Product classifications are injected through a versioned rule set.
 * This function does not calculate taxes and does not infer missing exemptions.
 */
export function resolveProductTaxProfile({
  productId,
  taxpayerProfile,
  rules
}) {
  if (typeof productId !== 'string' || productId.trim() === '') {
    throw new TaxProfileResolutionError('INVALID_PRODUCT_ID', 'productId is required');
  }
  if (taxpayerProfile !== TAXPAYER_PF_RESIDENT_BR) {
    throw new TaxProfileResolutionError(
      'UNSUPPORTED_TAXPAYER_PROFILE',
      'Only Brazilian individual tax residents are supported'
    );
  }
  if (!rules || typeof rules !== 'object' ||
      typeof rules.ruleSetId !== 'string' ||
      rules.taxpayerProfile !== TAXPAYER_PF_RESIDENT_BR ||
      !rules.productTaxProfiles || typeof rules.productTaxProfiles !== 'object') {
    throw new TaxProfileResolutionError(
      'INVALID_RULE_SET',
      'A versioned rule set for Brazilian individual tax residents is required'
    );
  }

  const productKey = productId.trim().toUpperCase();
  const definition = rules.productTaxProfiles[productKey];
  if (!definition || typeof definition !== 'object') {
    throw new TaxProfileResolutionError(
      'UNKNOWN_PRODUCT',
      `No tax profile is defined for product: ${productKey}`
    );
  }

  const incomeTaxProfile = INCOME_TAX_PROFILE_MAP[definition.incomeTax];
  if (!incomeTaxProfile) {
    throw new TaxProfileResolutionError(
      'UNRESOLVED_INCOME_TAX_PROFILE',
      `Income tax classification is unresolved for product: ${productKey}`
    );
  }

  const iofProfile = IOF_PROFILE_MAP[definition.iof];
  if (!iofProfile) {
    throw new TaxProfileResolutionError(
      'UNRESOLVED_IOF_PROFILE',
      `IOF classification is unresolved for product: ${productKey}`
    );
  }

  return Object.freeze({
    productId: productKey,
    taxpayerProfile,
    incomeTaxProfile,
    iofProfile,
    ruleSetId: rules.ruleSetId,
    referenceDate: rules.referenceDate ?? null
  });
}
