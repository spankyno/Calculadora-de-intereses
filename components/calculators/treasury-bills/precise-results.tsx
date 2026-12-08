"use client";

import * as React from "react";
import { Copy, Printer, Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  type PreciseTreasuryInput,
  type PreciseTreasuryResult,
} from "@/lib/calculators/treasury-bills";
import { formatCurrency, formatPercent, formatNumber } from "@/lib/utils";

interface PreciseResultsProps {
  input: PreciseTreasuryInput;
  result: PreciseTreasuryResult | null;
}

export function PreciseResults({ input, result }: PreciseResultsProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    if (!result) return;
    const text = [
      "Cálculo preciso de Letras del Tesoro (Banco de España · ACTUAL/360)",
      "",
      `Nominal: ${formatCurrency(input.nominal)}`,
      `Fecha de emisión: ${input.issueDate}`,
      `Fecha de amortización: ${input.maturityDate}`,
      `Interés anual: ${formatPercent(input.annualRatePct, 3)}`,
      `Días del plazo: ${result.days}`,
      `Método: ${result.isCompound ? "Interés compuesto (d > 365)" : "Interés simple (d ≤ 365)"}`,
      "",
      `Valor efectivo: ${formatCurrency(result.effectiveValue)}`,
      `Precio unitario: ${formatNumber(result.unitPricePct, 3)} %`,
      `Interés bruto: ${formatCurrency(result.interestGross)}`,
      `Rentabilidad del plazo: ${formatPercent(result.periodYieldPercent)}`,
      `Rentabilidad anualizada (base 360): ${formatPercent(result.annualizedYieldPercent)}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // portapapeles no disponible
    }
  };

  if (!result) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-12 text-center">
        <Info className="mx-auto h-8 w-8 text-muted-foreground/60" />
        <p className="mt-3 text-sm text-muted-foreground">
          Introduce un nominal positivo, fechas válidas (amortización posterior a
          emisión) y el interés anual para ver el valor efectivo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5" id="preciso-imprimible">
      {/* Resumen principal */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          label="Valor efectivo"
          value={formatCurrency(result.effectiveValue)}
          hint="Importe a pagar hoy (P_efectivo)"
          highlight
        />
        <MetricCard
          label="Precio unitario"
          value={`${formatNumber(result.unitPricePct, 3)} %`}
          hint="% sobre el nominal (3 decimales)"
        />
        <MetricCard
          label="Interés bruto"
          value={formatCurrency(result.interestGross)}
          hint="Nominal − Valor efectivo"
          gain
        />
        <MetricCard
          label="Días del plazo"
          value={String(result.days)}
          hint={
            result.isCompound
              ? "Interés compuesto (d > 365)"
              : "Interés simple (d ≤ 365)"
          }
        />
      </div>

      {/* Detalle de rentabilidades */}
      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-sm font-semibold text-foreground">
          Rentabilidad resultante
        </h3>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-baseline justify-between gap-2 rounded-xl bg-muted/40 px-4 py-3">
            <dt className="text-xs text-muted-foreground">Del plazo</dt>
            <dd className="font-display text-lg font-medium num-tabular">
              {formatPercent(result.periodYieldPercent)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-2 rounded-xl bg-muted/40 px-4 py-3">
            <dt className="text-xs text-muted-foreground">
              Anualizada (base 360)
            </dt>
            <dd className="font-display text-lg font-medium num-tabular">
              {formatPercent(result.annualizedYieldPercent)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Fórmula aplicada */}
      <div className="rounded-2xl border border-border bg-muted/20 p-5 text-sm leading-relaxed text-muted-foreground">
        <p className="font-semibold text-foreground">Fórmula aplicada</p>
        <p className="mt-2 font-mono text-xs sm:text-sm">
          {result.isCompound ? (
            <>
              P<sub>efectivo</sub> = N / (1 + i<sub>anual</sub>)
              <sup>(días/360)</sup>
            </>
          ) : (
            <>
              P<sub>efectivo</sub> = N / (1 + i<sub>anual</sub> · (días/360))
            </>
          )}
        </p>
        <p className="mt-2 text-xs">
          Convención ACTUAL/360 · Banco de España. Nominal ={" "}
          {formatCurrency(input.nominal)}, i ={" "}
          {formatPercent(input.annualRatePct, 3)}, d = {result.days}.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="gap-1.5"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-gain" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copiado" : "Copiar resumen"}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.print()}
          className="gap-1.5"
        >
          <Printer className="h-3.5 w-3.5" />
          Exportar PDF
        </Button>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  hint,
  highlight,
  gain,
}: {
  label: string;
  value: string;
  hint?: string;
  highlight?: boolean;
  gain?: boolean;
}) {
  return (
    <div
      className={[
        "rounded-2xl border p-5",
        highlight
          ? "border-primary/30 bg-primary/5"
          : "border-border bg-card",
      ].join(" ")}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={[
          "mt-1 font-display text-2xl font-medium num-tabular",
          gain ? "text-gain" : "text-foreground",
        ].join(" ")}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
