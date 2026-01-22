"use client";

import React, { useMemo } from "react";
import IntradayChart from "./IntradayChart";
import StockChart from "./StockChart";

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

type IntervalKey = "1m" | "5m" | "15m" | "1h" | "1d" | "1w" | "1mo";

export default function HybridStockChart({
  intervalKey,
  tvSymbol,
  tvInterval,
  theme,
  resetKey,
  candles,
  loading,
}: {
  intervalKey: IntervalKey;
  tvSymbol: string;
  tvInterval: "D" | "W" | "M"; // cuma dipakai saat non-intraday
  theme: "light" | "dark";
  resetKey: number;
  candles: Candle[];
  loading?: boolean;
}) {
  const isIntraday = useMemo(
    () => ["1m", "5m", "15m", "1h"].includes(intervalKey),
    [intervalKey]
  );

  if (isIntraday) {
    return (
      <IntradayChart
        candles={candles}
        loading={loading}
        resetKey={resetKey}
        theme={theme}
      />
    );
  }

  return (
    <StockChart
      tvSymbol={tvSymbol}
      interval={tvInterval}
      theme={theme}
      resetKey={resetKey}
    />
  );
}
