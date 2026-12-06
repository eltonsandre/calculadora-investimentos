/**
 * Calcula o saldo bruto de um lote de CDB prefixado.
 *
 * Convenção:
 * - annualRate é uma taxa anual efetiva em decimal (12% = 0.12).
 * - businessDays é a quantidade inteira de dias úteis já apurada
 *   pelo calendário financeiro selecionado para o produto.
 * - Base fixa de 252 dias úteis por ano.
 * - Não aplica impostos, custos, inflação ou arredondamento monetário.
 *
 * @param {{ principal: number, annualRate: number, businessDays: number }} input
 * @returns {number} Saldo bruto sem arredondamento intermediário.
 * @throws {RangeError} Quando uma entrada ou o resultado é inválido.
 */
export function calculateFixedRate({ principal, annualRate, businessDays } = {}) {
  if (
    typeof principal !== 'number' ||
    !Number.isFinite(principal) ||
    principal < 0
  ) {
    throw new RangeError('principal deve ser um número finito maior ou igual a zero');
  }

  if (
    typeof annualRate !== 'number' ||
    !Number.isFinite(annualRate) ||
    annualRate <= -1
  ) {
    throw new RangeError('annualRate deve ser um número finito maior que -1');
  }

  if (
    typeof businessDays !== 'number' ||
    !Number.isSafeInteger(businessDays) ||
    businessDays < 0
  ) {
    throw new RangeError('businessDays deve ser um inteiro seguro maior ou igual a zero');
  }

  if (principal === 0 || businessDays === 0) {
    return principal;
  }

  const factor = Math.pow(1 + annualRate, businessDays / 252);
  const result = principal * factor;

  if (!Number.isFinite(factor) || !Number.isFinite(result)) {
    throw new RangeError('o cálculo produziu um resultado fora da faixa numérica representável');
  }

  return result;
}
