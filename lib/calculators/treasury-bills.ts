/**
 * Motor de cálculo de las Letras del Tesoro (módulo "Letras del Tesoro").
 * Son instrumentos de deuda a corto plazo emitidos al descuento: se
 * compran por debajo de su valor nominal y se reembolsan por el nominal
 * completo al vencimiento (no pagan cupón periódico).
 *
 * Convención Banco de España / Tesoro Público: ACTUAL/360.
 *
 *  - Si d ≤ 365 (interés simple):
 *      V_efectivo = N / (1 + i · (d / 360))
 *  - Si d > 365 (interés compuesto):
 *      V_efectivo = N / (1 + i)^(d / 360)
 *
 * Dos modos de uso:
 *  1. Cálculo rápido: capital + TIR anual por plazo (3/6/9/12 m).
 *     Los días se estiman con el calendario típico de emisiones.
 *  2. Cálculo preciso: nominal + fechas de emisión/amortización + i anual.
 *     Los días son la diferencia natural entre ambas fechas.
 *
 * Mecánica de la suscripción (como en Tesoro Directo), modo rápido:
 *  - Se solicita un nº entero de letras de 1.000 € nominales.
 *  - "Capital invertido" = nº de letras × 1.000 € (lo que se reserva).
 *  - "Sobrante" = interés bruto: nominal − precio real de adquisición.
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

/** Valor nominal de cada letra individual (modo rápido / Tesoro Directo) */
export const NOMINAL_PER_LETRA = 1000;

/* -------------------------------------------------------------------------- */
/*  Núcleo de valoración Banco de España (ACTUAL/360)                          */
/* -------------------------------------------------------------------------- */

/**
 * Calcula el valor efectivo (precio de adquisición) según la convención
 * ACTUAL/360 del Banco de España / Tesoro Público.
 *
 * @param nominal  Capital nominal a vencimiento (N)
 * @param days     Días naturales del plazo (d > 0)
 * @param annualRatePct  Interés anual en porcentaje (ej. 2.999)
 * @returns Valor efectivo sin redondear
 */
export function computeEffectiveValue(
  nominal: number,
  days: number,
  annualRatePct: number
): number {
  if (!(nominal > 0) || !(days > 0) || !Number.isFinite(annualRatePct)) {
    return NaN;
  }
  const i = annualRatePct / 100;
  if (days <= 365) {
    // Interés simple
    return nominal / (1 + i * (days / 360));
  }
  // Interés compuesto
  return nominal / Math.pow(1 + i, days / 360);
}

/**
 * Redondea el valor efectivo a 2 decimales (euros).
 */
export function roundEffectiveValue(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Precio unitario en % sobre el nominal, redondeado a 3 decimales.
 */
export function unitPricePercent(effectiveValue: number, nominal: number): number {
  if (!(nominal > 0) || !Number.isFinite(effectiveValue)) return NaN;
  return Math.round((effectiveValue / nominal) * 100 * 1000) / 1000;
}

/**
 * Diferencia en días naturales entre dos fechas (YYYY-MM-DD o Date).
 * Usa mediodía UTC para evitar problemas de zona horaria / DST.
 */
export function daysBetween(
  issueDate: string | Date,
  maturityDate: string | Date
): number {
  const toUtcNoon = (d: string | Date): number => {
    if (typeof d === "string") {
      const [y, m, day] = d.split("-").map(Number);
      return Date.UTC(y, m - 1, day, 12, 0, 0);
    }
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
  };
  const ms = toUtcNoon(maturityDate) - toUtcNoon(issueDate);
  return Math.round(ms / MS_PER_DAY);
}

/* -------------------------------------------------------------------------- */
/*  Modo rápido: capital + TIR por plazo                                      */
/* -------------------------------------------------------------------------- */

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
  /** Precio de adquisición de una letra (por 1.000 € de nominal), 2 decimales */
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

  // Misma fórmula Banco de España: simple ≤ 365, compuesto > 365 (ACT/360)
  const rawPrice = computeEffectiveValue(NOMINAL_PER_LETRA, days, annualRate);
  const price = roundEffectiveValue(rawPrice);

  const numLetras = Math.max(Math.floor(capitalToInvest / NOMINAL_PER_LETRA), 0);
  const capitalInvested = numLetras * NOMINAL_PER_LETRA;
  // Coste real con precio unitario redondeado a 2 decimales (como en subasta)
  const realCost = roundEffectiveValue(numLetras * price);
  const leftover = roundEffectiveValue(capitalInvested - realCost);

  const grossYieldPercent =
    realCost > 0 ? ((capitalInvested - realCost) / realCost) * 100 : 0;
  const grossYieldAnnualizedPercent =
    days > 0 ? grossYieldPercent * (360 / days) : 0;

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

/* -------------------------------------------------------------------------- */
/*  Modo preciso: nominal + fechas + interés anual                            */
/* -------------------------------------------------------------------------- */

export interface PreciseTreasuryInput {
  /** Capital nominal a vencimiento (N), en euros */
  nominal: number;
  /** Fecha de emisión (YYYY-MM-DD) */
  issueDate: string;
  /** Fecha de amortización / vencimiento (YYYY-MM-DD) */
  maturityDate: string;
  /** Interés anual en porcentaje (ej. 2.999) */
  annualRatePct: number;
}

export interface PreciseTreasuryResult {
  days: number;
  /** true si se aplicó interés compuesto (d > 365) */
  isCompound: boolean;
  /** Valor efectivo sin redondear (uso interno) */
  effectiveValueRaw: number;
  /** Valor efectivo en euros, redondeado a 2 decimales */
  effectiveValue: number;
  /** Precio unitario (% sobre el nominal), 3 decimales */
  unitPricePct: number;
  /** Interés bruto = Nominal − Valor efectivo */
  interestGross: number;
  /** Rentabilidad del plazo sobre el precio pagado, en % */
  periodYieldPercent: number;
  /** Rentabilidad anualizada (base 360), en % */
  annualizedYieldPercent: number;
}

export function calculatePreciseTreasuryBill(
  input: PreciseTreasuryInput
): PreciseTreasuryResult | null {
  const { nominal, issueDate, maturityDate, annualRatePct } = input;
  const days = daysBetween(issueDate, maturityDate);

  if (!(nominal > 0) || !(days > 0) || !Number.isFinite(annualRatePct)) {
    return null;
  }

  const effectiveValueRaw = computeEffectiveValue(nominal, days, annualRatePct);
  if (!Number.isFinite(effectiveValueRaw)) return null;

  const effectiveValue = roundEffectiveValue(effectiveValueRaw);
  const unitPricePct = unitPricePercent(effectiveValue, nominal);
  const interestGross = roundEffectiveValue(nominal - effectiveValue);

  const periodYieldPercent =
    effectiveValue > 0 ? (interestGross / effectiveValue) * 100 : 0;
  const annualizedYieldPercent =
    days > 0 ? periodYieldPercent * (360 / days) : 0;

  return {
    days,
    isCompound: days > 365,
    effectiveValueRaw,
    effectiveValue,
    unitPricePct,
    interestGross,
    periodYieldPercent,
    annualizedYieldPercent,
  };
}

export function isValidPreciseTreasuryInput(
  input: Partial<PreciseTreasuryInput>
): boolean {
  if (
    typeof input.nominal !== "number" ||
    !(input.nominal > 0) ||
    typeof input.annualRatePct !== "number" ||
    !Number.isFinite(input.annualRatePct) ||
    !input.issueDate ||
    !input.maturityDate
  ) {
    return false;
  }
  const d = daysBetween(input.issueDate, input.maturityDate);
  return d > 0;
}

export function createDefaultPreciseTreasuryInput(): PreciseTreasuryInput {
  // Ejemplo de referencia del Banco de España (MD)
  return {
    nominal: 10000,
    issueDate: "2026-10-09",
    maturityDate: "2027-10-08",
    annualRatePct: 2.999,
  };
}

export { generateScenarioId };
