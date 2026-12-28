"use client";

import {
  AccountBalanceOutlined,
  AssuredWorkloadOutlined,
  CalculateOutlined,
  CurrencyExchangeOutlined,
  EventOutlined,
  LocalAtmOutlined,
  PercentOutlined,
  ReceiptLongOutlined,
  SavingsOutlined,
  SellOutlined,
  TextFieldsOutlined,
  TrendingDownOutlined,
} from "@mui/icons-material";
import type { ComponentType, ReactNode } from "react";
import { Deposit, Emi, Interest } from "./loans";
import { CALCULATOR_NAMES, type CalculatorId } from "./names";
import { CashCount, Days, Depreciation, Percent, Price, Words } from "./small";
import { Tape } from "./Tape";
import { Gst, Tds } from "./tax";

/** Its icon, itself, and about how high its card is, to share the cards out over the columns. */
const PARTS: Record<CalculatorId, [icon: ReactNode, Part: ComponentType, height: number]> = {
  tape: [<CalculateOutlined key="i" />, Tape, 361],
  gst: [<ReceiptLongOutlined key="i" />, Gst, 347],
  interest: [<PercentOutlined key="i" />, Interest, 334],
  cash: [<LocalAtmOutlined key="i" />, CashCount, 293],
  tds: [<AssuredWorkloadOutlined key="i" />, Tds, 380],
  emi: [<AccountBalanceOutlined key="i" />, Emi, 291],
  percent: [<CurrencyExchangeOutlined key="i" />, Percent, 249],
  days: [<EventOutlined key="i" />, Days, 238],
  price: [<SellOutlined key="i" />, Price, 309],
  words: [<TextFieldsOutlined key="i" />, Words, 238],
  deposit: [<SavingsOutlined key="i" />, Deposit, 379],
  depreciation: [<TrendingDownOutlined key="i" />, Depreciation, 290],
};

export const CALCULATORS = CALCULATOR_NAMES.map((one) => {
  const [icon, Part, height] = PARTS[one.id];
  return { ...one, icon, Part, height };
});
