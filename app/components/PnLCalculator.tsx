"use client";

import React, { useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatIDR, formatNumber, parseFlexibleNumber } from "@/app/lib/number";

type Props = {
  currentPrice?: number;
  symbol?: string;
};

const numString = (
  label: string,
  opts?: { min?: number; allowZero?: boolean }
) => {
  const min = opts?.min ?? 0;
  const allowZero = opts?.allowZero ?? true;

  return z
    .string()
    .trim()
    .min(1, `${label} wajib diisi`)
    .refine((s) => {
      const n = parseFlexibleNumber(s);
      if (!Number.isFinite(n)) return false;
      if (!allowZero && n === 0) return false;
      return n >= min;
    }, `${label} harus angka${min > 0 ? ` ≥ ${min}` : ""}${!allowZero ? " (tidak boleh 0)" : ""}`);
};

const schema = z.object({
  buyPrice: numString("Harga beli", { min: 0, allowZero: false }),
  sellPrice: numString("Harga jual", { min: 0, allowZero: false }),
  lots: numString("Jumlah lot", { min: 1, allowZero: false }),
  buyFeePct: numString("Fee beli (%)", { min: 0, allowZero: true }),
  sellFeePct: numString("Fee jual (%)", { min: 0, allowZero: true }),
  sellTaxPct: numString("Pajak jual (%)", { min: 0, allowZero: true }),
});

type FormValues = z.infer<typeof schema>;

function clamp0(n: number) {
  return n < 0 ? 0 : n;
}

export default function PnLCalculator({ currentPrice, symbol }: Props) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      buyPrice: "1000",
      sellPrice: "1100",
      lots: "10",
      buyFeePct: "0.15",
      sellFeePct: "0.25",
      sellTaxPct: "0.10",
    },
    mode: "onChange",
  });

  const v = watch();

  const buyPrice = clamp0(parseFlexibleNumber(v.buyPrice));
  const sellPrice = clamp0(parseFlexibleNumber(v.sellPrice));
  const lots = Math.floor(clamp0(parseFlexibleNumber(v.lots)));
  const shares = lots * 100;

  const buyFeePct = clamp0(parseFlexibleNumber(v.buyFeePct));
  const sellFeePct = clamp0(parseFlexibleNumber(v.sellFeePct));
  const sellTaxPct = clamp0(parseFlexibleNumber(v.sellTaxPct));

  const buyGross = buyPrice * shares;
  const buyFee = buyGross * (buyFeePct / 100);
  const buyTotal = buyGross + buyFee;

  const sellGross = sellPrice * shares;
  const sellFee = sellGross * (sellFeePct / 100);
  const sellTax = sellGross * (sellTaxPct / 100);
  const sellNet = sellGross - sellFee - sellTax;

  const pnl = sellNet - buyTotal;
  const pnlPct = buyTotal > 0 ? (pnl / buyTotal) * 100 : 0;
  const pnlPerShare = shares > 0 ? pnl / shares : 0;

  const netSellFactor = 1 - (sellFeePct + sellTaxPct) / 100;
  const breakevenSellPrice =
    shares > 0 && netSellFactor > 0 ? buyTotal / (shares * netSellFactor) : 0;

  const isProfit = pnl >= 0;

  const inputBase =
    "w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-base outline-none ring-offset-2 focus:ring-2 focus:ring-neutral-900/20 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:focus:ring-neutral-100/10";
  const sanitizeNumeric = (s: string) => s.replace(/[^\d.,-]/g, "");

  const headerRight = useMemo(() => {
    if (currentPrice == null) return null;
    return (
      <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
        <div className="flex items-center gap-2">
          <span className="text-neutral-500 dark:text-neutral-400">
            Last close
          </span>
          <span className="font-medium">{formatNumber(currentPrice, 2)}</span>
          {symbol ? <span className="text-neutral-400">•</span> : null}
          {symbol ? (
            <span className="text-neutral-500 dark:text-neutral-400">
              {symbol}
            </span>
          ) : null}
        </div>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() =>
              setValue("buyPrice", String(currentPrice), {
                shouldValidate: true,
              })
            }
            className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-800"
          >
            Set Buy = last
          </button>
          <button
            type="button"
            onClick={() =>
              setValue("sellPrice", String(currentPrice), {
                shouldValidate: true,
              })
            }
            className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-xs hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-800"
          >
            Set Sell = last
          </button>
        </div>
      </div>
    );
  }, [currentPrice, setValue, symbol]);

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
            Kalkulator PNL
          </h2>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            Input pakai lot (1 lot = 100 lembar). Fee & pajak dalam persen.
          </p>
        </div>
        {headerRight}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Form */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Harga Beli (per lembar)"
              helper="Contoh: 1000"
              error={errors.buyPrice?.message}
            >
              <input
                {...register("buyPrice")}
                inputMode="decimal"
                className={inputBase}
                onChange={(e) =>
                  setValue("buyPrice", sanitizeNumeric(e.target.value), {
                    shouldValidate: true,
                  })
                }
              />
            </Field>

            <Field
              label="Harga Jual (per lembar)"
              helper="Contoh: 1100"
              error={errors.sellPrice?.message}
            >
              <input
                {...register("sellPrice")}
                inputMode="decimal"
                className={inputBase}
                onChange={(e) =>
                  setValue("sellPrice", sanitizeNumeric(e.target.value), {
                    shouldValidate: true,
                  })
                }
              />
            </Field>

            <Field
              label="Jumlah (Lot)"
              helper={`= ${formatNumber(shares, 0)} lembar`}
              error={errors.lots?.message}
            >
              <input
                {...register("lots")}
                inputMode="numeric"
                className={inputBase}
                onChange={(e) =>
                  setValue("lots", sanitizeNumeric(e.target.value), {
                    shouldValidate: true,
                  })
                }
              />
            </Field>

            <Field
              label="Fee Beli (%)"
              helper="Contoh umum: 0.15"
              error={errors.buyFeePct?.message}
            >
              <input
                {...register("buyFeePct")}
                inputMode="decimal"
                className={inputBase}
                onChange={(e) =>
                  setValue("buyFeePct", sanitizeNumeric(e.target.value), {
                    shouldValidate: true,
                  })
                }
              />
            </Field>

            <Field
              label="Fee Jual (%)"
              helper="Contoh umum: 0.25"
              error={errors.sellFeePct?.message}
            >
              <input
                {...register("sellFeePct")}
                inputMode="decimal"
                className={inputBase}
                onChange={(e) =>
                  setValue("sellFeePct", sanitizeNumeric(e.target.value), {
                    shouldValidate: true,
                  })
                }
              />
            </Field>

            <Field
              label="Pajak Jual (%)"
              helper="Kalau gak dipakai, isi 0"
              error={errors.sellTaxPct?.message}
            >
              <input
                {...register("sellTaxPct")}
                inputMode="decimal"
                className={inputBase}
                onChange={(e) =>
                  setValue("sellTaxPct", sanitizeNumeric(e.target.value), {
                    shouldValidate: true,
                  })
                }
              />
            </Field>
          </div>

          <div className="mt-5 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
            <div className="flex items-center justify-between">
              <span>Total lembar</span>
              <span className="font-medium">{formatNumber(shares, 0)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span>Break-even Sell Price</span>
              <span className="font-medium">
                {shares > 0 ? formatNumber(breakevenSellPrice, 2) : "-"}
              </span>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm dark:border-neutral-800 dark:bg-neutral-950">
          <div
            className={[
              "rounded-2xl p-5",
              isProfit
                ? "bg-emerald-50 dark:bg-emerald-950/40"
                : "bg-rose-50 dark:bg-rose-950/40",
            ].join(" ")}
          >
            <div className="text-sm text-neutral-600 dark:text-neutral-300">
              Net PNL
            </div>
            <div
              className={[
                "mt-1 text-3xl font-semibold tracking-tight",
                isProfit
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-rose-700 dark:text-rose-300",
              ].join(" ")}
            >
              {formatIDR(pnl)}
            </div>
            <div className="mt-2 text-sm text-neutral-700 dark:text-neutral-200">
              ROI:{" "}
              <span className="font-medium">{formatNumber(pnlPct, 2)}%</span> •
              Per lembar:{" "}
              <span className="font-medium">
                {formatNumber(pnlPerShare, 2)}
              </span>
            </div>
          </div>

          <div className="mt-5 grid gap-3 text-sm">
            <Row label="Buy Gross" value={formatIDR(buyGross)} />
            <Row
              label={`Buy Fee (${formatNumber(buyFeePct, 2)}%)`}
              value={formatIDR(buyFee)}
            />
            <Row label="Total Cost (Buy)" value={formatIDR(buyTotal)} strong />

            <div className="my-2 h-px bg-neutral-200 dark:bg-neutral-800" />

            <Row label="Sell Gross" value={formatIDR(sellGross)} />
            <Row
              label={`Sell Fee (${formatNumber(sellFeePct, 2)}%)`}
              value={formatIDR(sellFee)}
            />
            <Row
              label={`Sell Tax (${formatNumber(sellTaxPct, 2)}%)`}
              value={formatIDR(sellTax)}
            />
            <Row label="Sell Net" value={formatIDR(sellNet)} strong />
          </div>
        </div>
      </div>
    </section>
  );
}

function Field({
  label,
  helper,
  error,
  children,
}: {
  label: string;
  helper?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
        {label}
      </label>
      {children}
      {error ? (
        <div className="mt-1 text-xs text-red-600">{error}</div>
      ) : helper ? (
        <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
          {helper}
        </div>
      ) : null}
    </div>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-neutral-600 dark:text-neutral-400">{label}</span>
      <span
        className={
          strong
            ? "font-semibold text-neutral-900 dark:text-neutral-100"
            : "font-medium text-neutral-800 dark:text-neutral-200"
        }
      >
        {value}
      </span>
    </div>
  );
}
