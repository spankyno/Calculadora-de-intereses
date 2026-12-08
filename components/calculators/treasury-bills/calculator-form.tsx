"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import {
  LETRA_TERMS,
  LETRA_TERM_LABELS,
  NOMINAL_PER_LETRA,
  type LetraTerm,
  type TreasuryBillsInput,
  type PreciseTreasuryInput,
} from "@/lib/calculators/treasury-bills";
import { useNumberInput } from "@/lib/hooks/use-number-input";

export type CalcMode = "rapido" | "preciso";

interface CalculatorFormProps {
  mode: CalcMode;
  onModeChange: (mode: CalcMode) => void;
  quickInput: TreasuryBillsInput;
  onQuickChange: (input: TreasuryBillsInput) => void;
  preciseInput: PreciseTreasuryInput;
  onPreciseChange: (input: PreciseTreasuryInput) => void;
}

export function CalculatorForm({
  mode,
  onModeChange,
  quickInput,
  onQuickChange,
  preciseInput,
  onPreciseChange,
}: CalculatorFormProps) {
  return (
    <div className="space-y-6">
      {/* Selector de modo */}
      <div className="space-y-2">
        <Label>Modo de cálculo</Label>
        <div className="inline-flex w-full rounded-xl border border-border bg-muted/40 p-1">
          <ModeButton
            active={mode === "rapido"}
            onClick={() => onModeChange("rapido")}
            label="Cálculo rápido"
            description="Capital + TIR por plazo"
          />
          <ModeButton
            active={mode === "preciso"}
            onClick={() => onModeChange("preciso")}
            label="Cálculo preciso"
            description="Fechas + interés anual"
          />
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {mode === "rapido"
            ? "Compara de un vistazo los 4 plazos habituales. Los días se estiman con el calendario típico de emisiones del Tesoro."
            : "Introduce las fechas exactas de emisión y amortización y el interés anual. Se aplica la fórmula oficial del Banco de España (ACTUAL/360)."}
        </p>
      </div>

      {mode === "rapido" ? (
        <QuickForm input={quickInput} onChange={onQuickChange} />
      ) : (
        <PreciseForm input={preciseInput} onChange={onPreciseChange} />
      )}
    </div>
  );
}

function ModeButton({
  active,
  onClick,
  label,
  description,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  description: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex flex-1 flex-col items-start rounded-lg px-3 py-2 text-left transition-colors",
        active
          ? "bg-card text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      ].join(" ")}
    >
      <span className="text-xs font-semibold">{label}</span>
      <span className="text-[10px] opacity-80">{description}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Formulario modo rápido                                                     */
/* -------------------------------------------------------------------------- */

function QuickForm({
  input,
  onChange,
}: {
  input: TreasuryBillsInput;
  onChange: (input: TreasuryBillsInput) => void;
}) {
  const capital = useNumberInput(input.capitalToInvest);
  const rate3m = useNumberInput(input.rates["3m"]);
  const rate6m = useNumberInput(input.rates["6m"]);
  const rate9m = useNumberInput(input.rates["9m"]);
  const rate12m = useNumberInput(input.rates["12m"]);

  const rateInputs: Record<LetraTerm, ReturnType<typeof useNumberInput>> = {
    "3m": rate3m,
    "6m": rate6m,
    "9m": rate9m,
    "12m": rate12m,
  };

  React.useEffect(() => {
    onChange({
      ...input,
      capitalToInvest: Number.isFinite(capital.value) ? capital.value : 0,
      rates: {
        "3m": Number.isFinite(rate3m.value) ? rate3m.value : 0,
        "6m": Number.isFinite(rate6m.value) ? rate6m.value : 0,
        "9m": Number.isFinite(rate9m.value) ? rate9m.value : 0,
        "12m": Number.isFinite(rate12m.value) ? rate12m.value : 0,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capital.raw, rate3m.raw, rate6m.raw, rate9m.raw, rate12m.raw]);

  const capitalError =
    Number.isFinite(capital.value) && capital.value < NOMINAL_PER_LETRA;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="capital">Capital a invertir</Label>
          <InfoTooltip
            text={`Cada letra tiene un nominal de ${NOMINAL_PER_LETRA.toLocaleString("es-ES")} €. Se compran en unidades enteras: el nº de letras es el capital dividido entre 1.000 € (redondeado a la baja).`}
          />
        </div>
        <div className="relative">
          <Input
            id="capital"
            inputMode="decimal"
            value={capital.raw}
            onChange={(e) => capital.onChange(e.target.value)}
            placeholder="10.000"
            error={capitalError}
            className="pr-10 text-lg font-semibold"
            aria-invalid={capitalError}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">
            €
          </span>
        </div>
        {capitalError && (
          <p className="text-xs text-destructive">
            El capital debe ser de al menos{" "}
            {NOMINAL_PER_LETRA.toLocaleString("es-ES")} € (el nominal de una
            letra).
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Label>Rentabilidad por plazo (TIR anual)</Label>
          <InfoTooltip text="El tipo de interés marginal resultante de la última subasta de letras para cada plazo. Actualízalo con los datos publicados en tesoro.es para una estimación más precisa." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          {LETRA_TERMS.map((term) => (
            <div key={term} className="space-y-1">
              <Label className="text-[11px] font-normal normal-case text-muted-foreground">
                {LETRA_TERM_LABELS[term]}
              </Label>
              <div className="relative">
                <Input
                  inputMode="decimal"
                  value={rateInputs[term].raw}
                  onChange={(e) => rateInputs[term].onChange(e.target.value)}
                  className="pr-8"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  %
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Formulario modo preciso                                                    */
/* -------------------------------------------------------------------------- */

function PreciseForm({
  input,
  onChange,
}: {
  input: PreciseTreasuryInput;
  onChange: (input: PreciseTreasuryInput) => void;
}) {
  const nominal = useNumberInput(input.nominal);
  const rate = useNumberInput(input.annualRatePct);

  React.useEffect(() => {
    onChange({
      ...input,
      nominal: Number.isFinite(nominal.value) ? nominal.value : 0,
      annualRatePct: Number.isFinite(rate.value) ? rate.value : 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nominal.raw, rate.raw]);

  const nominalError = Number.isFinite(nominal.value) && nominal.value <= 0;
  const datesError =
    Boolean(input.issueDate) &&
    Boolean(input.maturityDate) &&
    input.maturityDate <= input.issueDate;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="nominal">Capital nominal (N)</Label>
          <InfoTooltip text="Valor de amortización a vencimiento. Es el importe que recibirás al final del plazo (columna de nominal en la subasta)." />
        </div>
        <div className="relative">
          <Input
            id="nominal"
            inputMode="decimal"
            value={nominal.raw}
            onChange={(e) => nominal.onChange(e.target.value)}
            placeholder="10.000"
            error={nominalError}
            className="pr-10 text-lg font-semibold"
            aria-invalid={nominalError}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">
            €
          </span>
        </div>
        {nominalError && (
          <p className="text-xs text-destructive">
            El nominal debe ser mayor que 0 €.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="issueDate">Fecha de emisión</Label>
            <InfoTooltip text="Fecha de inicio de la emisión (liquidación). Los días del plazo se calculan como diferencia natural hasta la amortización." />
          </div>
          <Input
            id="issueDate"
            type="date"
            value={input.issueDate}
            onChange={(e) =>
              onChange({ ...input, issueDate: e.target.value })
            }
            error={datesError}
          />
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="maturityDate">Fecha de amortización</Label>
            <InfoTooltip text="Fecha de vencimiento en la que se reembolsa el nominal completo." />
          </div>
          <Input
            id="maturityDate"
            type="date"
            value={input.maturityDate}
            onChange={(e) =>
              onChange({ ...input, maturityDate: e.target.value })
            }
            error={datesError}
          />
        </div>
      </div>
      {datesError && (
        <p className="text-xs text-destructive">
          La fecha de amortización debe ser posterior a la de emisión.
        </p>
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Label htmlFor="annualRate">Interés anual</Label>
          <InfoTooltip text="Tasa de interés anual (tanto por ciento). Ejemplo: 2,999 para 2,999 %. Se convierte a tanto por uno (i = i%/100) en la fórmula." />
        </div>
        <div className="relative">
          <Input
            id="annualRate"
            inputMode="decimal"
            value={rate.raw}
            onChange={(e) => rate.onChange(e.target.value)}
            placeholder="2,999"
            className="pr-8"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            %
          </span>
        </div>
      </div>
    </div>
  );
}
