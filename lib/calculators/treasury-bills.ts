/**
 * Motor de cálculo de las Letras del Tesoro (módulo "Letras del Tesoro").
 * Son instrumentos de deuda a corto plazo emitidos al descuento: se
 * compran por debajo de su valor nominal y se reembolsan por el nominal
 * completo al vencimiento (no pagan cupón periódico).
 *
 * Precio de adquisición = Nominal / (1 + rentabilidad × días/360)
 * (convención ACT/360 del Tesoro Público) para plazos de hasta 365 días, y
 * Nominal / (1 + rentabilidad)^(días/360) para plazos superiores.
 * Los días se estiman automáticamente con el calendario de emisiones.
 *
 * Mecánica de la suscripción (como en Tesoro Directo):
 *  - Se solicita un nº entero de letras de 1.000 € nominales.
 *  - "Capital invertido" = nº de letras × 1.000 € (lo que se reserva).
 *  - "Sobrante" = interés bruto: la diferencia entre el nominal y el precio
 *    real de adquisición, que el Tesoro devuelve tras la subasta.
 *  - "Coste real de adquisición" = Capital invertido − Sobrante.
 *
 * No se aplica retención en origen, por lo que no hay tipo impositivo.
 *
 * Lógica pura, sin dependencias de React.
 */
import { generateScenarioId } from "./shared";

export type LetraTerm = "3m" | "6m" | "9m" | "12m";

export const LETRA_TERMS: LetraTerm[] = ["3m", "6m", "9m", "12m"];

export const LETRA_TERM_LABELS: Record<LetraTerm, string> = {
  "3m": "3 meses",
  "6m": "6 meses",
  "9m": "9 meses",
  "12m": "12 meses",
};

/** Meses de cada plazo */
const LETRA_TERM_MONTHS: Record<LetraTerm, number> = {
  "3m": 3,
  "6m": 6,
  "9m": 9,
  "12m": 12,
};

const MS_PER_DAY = 86_400_000;

/**
 * Primer viernes de un mes cuyo día del mes sea >= `fromDay` (UTC).
 * Las letras se emiten y vencen siempre en viernes, y según el calendario
 * del Tesoro/Banco de España:
 *  - emisión de 6 y 12 meses: viernes entre los días 4 y 10 del mes
 *  - emisión de 3 y 9 meses: viernes entre los días 11 y 17 del mes
 *  - vencimiento: viernes entre los días 4 y 10 del mes de destino
 * (p. ej. dic-2026: 6m → 182 d, 12m → 371 d; 3m → 84 d, 9m → 273 d).
 */
function fridayFrom(year: number, month: number, fromDay: number): number {
  for (let day = fromDay; day < fromDay + 7; day++) {
    const t = Date.UTC(year, month, day);
    if (new Date(t).getUTCDay() === 5) return t;
  }
  return Date.UTC(year, month, fromDay);
}

/**
 * Estima los días hasta el vencimiento de la próxima emisión de cada plazo
 * a partir de la fecha de referencia (por defecto, hoy).
 */
export function estimateLetraDays(
  term: LetraTerm,
  referenceDate: Date = new Date()
): number {
  const ref = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const issueFromDay = term === "3m" || term === "9m" ? 11 : 4;

  let year = referenceDate.getFullYear();
  let month = referenceDate.getMonth();
  let issue = fridayFrom(year, month, issueFromDay);
  if (issue < ref) {
    month += 1;
    issue = fridayFrom(year, month, issueFromDay);
  }

  const issueDate = new Date(issue);
  const maturity = fridayFrom(
    issueDate.getUTCFullYear(),
    issueDate.getUTCMonth() + LETRA_TERM_MONTHS[term],
    4
  );
  return Math.round((maturity - issue) / MS_PER_DAY);
}

/** Valor nominal de cada letra individual */
export const NOMINAL_PER_LETRA = 1000;

export interface TreasuryBillsInput {
  /** Capital que el inversor quiere destinar a la compra */
  capitalToInvest: number;
  /** Rentabilidad anual simple (TIR) ofrecida en cada plazo, en % */
  rates: Record<LetraTerm, number>;
  /** Fecha de referencia para estimar los días (por defecto, hoy) */
  referenceDate?: Date;
}

export interface TreasuryBillResult {
  term: LetraTerm;
  days: number;
  /** Precio de adquisición de una letra (por 1.000 € de nominal) */
  price: number;
  /** Nº de letras enteras: floor(capital / 1.000) */
  numLetras: number;
  /** Capital invertido = nº de letras × 1.000 € */
  capitalInvested: number;
  /** Sobrante (interés bruto) = Capital invertido − Coste real de adquisición */
  leftover: number;
  /** Coste real de adquisición = Capital invertido − Sobrante */
  realCost: number;
  /** Rentabilidad bruta del plazo: (Capital invertido − Coste) / Coste × 100 */
  grossYieldPercent: number;
  /** Rentabilidad bruta anualizada (base 360 días), para comparar plazos */
  grossYieldAnnualizedPercent: number;
}

export function calculateTreasuryBill(
  input: TreasuryBillsInput,
  term: LetraTerm
): TreasuryBillResult {
  const { capitalToInvest, rates } = input;
  const days = estimateLetraDays(term, input.referenceDate);
  const annualRate = rates[term];

  // Hasta 1 año: interés simple ACT/360. Más de 1 año (p. ej. letras a 12
  // meses que vencen a 371 días): capitalización compuesta con base 360.
  const periodRate =
    days <= 365
      ? (annualRate / 100) * (days / 360)
      : Math.pow(1 + annualRate / 100, days / 360) - 1;
  const price = NOMINAL_PER_LETRA / (1 + periodRate);
  const numLetras = Math.max(Math.floor(capitalToInvest / NOMINAL_PER_LETRA), 0);

  const capitalInvested = numLetras * NOMINAL_PER_LETRA;
  const realCost = numLetras * price;
  const leftover = capitalInvested - realCost;

  const grossYieldPercent =
    realCost > 0 ? ((capitalInvested - realCost) / realCost) * 100 : 0;
  const grossYieldAnnualizedPercent = grossYieldPercent * (360 / days);

  return {
    term,
    days,
    price,
    numLetras,
    capitalInvested,
    leftover,
    realCost,
    grossYieldPercent,
    grossYieldAnnualizedPercent,
  };
}

export function calculateAllTreasuryBills(
  input: TreasuryBillsInput
): TreasuryBillResult[] {
  return LETRA_TERMS.map((term) => calculateTreasuryBill(input, term));
}

export function isValidTreasuryBillsInput(
  input: Partial<TreasuryBillsInput>
): boolean {
  return (
    typeof input.capitalToInvest === "number" &&
    input.capitalToInvest >= NOMINAL_PER_LETRA
  );
}

export function createDefaultTreasuryBillsInput(): TreasuryBillsInput {
  return {
    capitalToInvest: 10000,
    rates: {
      "3m": 2.15,
      "6m": 2.25,
      "9m": 2.3,
      "12m": 2.35,
    },
  };
}

export { generateScenarioId };
