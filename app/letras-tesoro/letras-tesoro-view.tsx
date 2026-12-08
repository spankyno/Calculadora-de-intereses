"use client";

import * as React from "react";
import { Zap } from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  CalculatorForm,
  type CalcMode,
} from "@/components/calculators/treasury-bills/calculator-form";
import { ResultsSection } from "@/components/calculators/treasury-bills/results-section";
import { PreciseResults } from "@/components/calculators/treasury-bills/precise-results";
import {
  calculateAllTreasuryBills,
  calculatePreciseTreasuryBill,
  createDefaultTreasuryBillsInput,
  createDefaultPreciseTreasuryInput,
  type TreasuryBillsInput,
  type PreciseTreasuryInput,
} from "@/lib/calculators/treasury-bills";

export function LetrasTesoroView() {
  const [mode, setMode] = React.useState<CalcMode>("rapido");
  const [quickInput, setQuickInput] = React.useState<TreasuryBillsInput>(
    createDefaultTreasuryBillsInput()
  );
  const [preciseInput, setPreciseInput] = React.useState<PreciseTreasuryInput>(
    createDefaultPreciseTreasuryInput()
  );

  const quickResults = React.useMemo(
    () => calculateAllTreasuryBills(quickInput),
    [quickInput]
  );
  const preciseResult = React.useMemo(
    () => calculatePreciseTreasuryBill(preciseInput),
    [preciseInput]
  );

  return (
    <div className="pb-20">
      <SiteHeader />

      <main className="container">
        {/* Hero */}
        <section className="pb-10 pt-4 sm:pb-14 sm:pt-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground shadow-sm">
            <Zap className="h-3 w-3 text-gold" />
            Letras del Tesoro · Cálculo instantáneo, sin registro
          </div>
          <h1 className="mt-4 max-w-2xl font-display text-4xl font-medium leading-[1.08] tracking-tight text-balance sm:text-5xl">
            Letras del Tesoro, plazo a plazo
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            Dos formas de calcular: el{" "}
            <strong className="font-semibold text-foreground">
              cálculo rápido
            </strong>{" "}
            compara los 4 plazos habituales con la TIR de subasta; el{" "}
            <strong className="font-semibold text-foreground">
              cálculo preciso
            </strong>{" "}
            aplica la fórmula oficial del Banco de España (ACTUAL/360) con
            fechas exactas de emisión y amortización.
          </p>
        </section>

        {/* Calculadora principal */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-[420px_1fr]">
          <Card className="h-fit animate-fade-up">
            <CardHeader>
              <CardTitle>Datos de la inversión</CardTitle>
              <CardDescription>
                Los resultados se actualizan al instante mientras escribes.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CalculatorForm
                mode={mode}
                onModeChange={setMode}
                quickInput={quickInput}
                onQuickChange={setQuickInput}
                preciseInput={preciseInput}
                onPreciseChange={setPreciseInput}
              />
            </CardContent>
          </Card>

          <Card className="animate-fade-up" style={{ animationDelay: "80ms" }}>
            <CardHeader>
              <CardTitle>
                {mode === "rapido"
                  ? "Comparativa por plazo"
                  : "Resultado del cálculo preciso"}
              </CardTitle>
              {mode === "preciso" ? (
                <CardDescription>
                  Valor efectivo y precio unitario según convención ACTUAL/360
                  del Banco de España.
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent>
              {mode === "rapido" ? (
                <ResultsSection results={quickResults} />
              ) : (
                <PreciseResults
                  input={preciseInput}
                  result={preciseResult}
                />
              )}
            </CardContent>
          </Card>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
