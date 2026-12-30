import { useId } from "react";
import { useLocale } from "next-intl";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { localeDirection } from "@/i18n/locales";
import { useFormat } from "@/i18n/use-format";
import {
  CHART_COLORS,
  chartTick,
  chartTooltipStyle,
  useMoney,
  type ChartPoint,
} from "./insight-kit";

export default function FinancialPlot({
  points,
  currency,
  primaryName,
  secondaryName,
}: {
  points: ChartPoint[];
  currency: string;
  primaryName: string;
  secondaryName: string;
}) {
  const gradientId = useId().replaceAll(":", "");
  const format = useFormat();
  const money = useMoney();
  const direction = localeDirection(useLocale());
  const day = (value: string, options: Intl.DateTimeFormatOptions) =>
    format.dateParts(value, { ...options, timeZone: "UTC" });
  const longDay = (value: string) => day(value, { dateStyle: "medium" });
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={256}>
      <AreaChart
        data={points}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={CHART_COLORS.ember}
              stopOpacity={0.2}
            />
            <stop
              offset="100%"
              stopColor={CHART_COLORS.ember}
              stopOpacity={0}
            />
          </linearGradient>
        </defs>
        <CartesianGrid
          strokeDasharray="3 4"
          vertical={false}
          stroke={CHART_COLORS.grid}
        />
        <XAxis
          dataKey="date"
          tickFormatter={(value: string) =>
            day(value, { month: "short", day: "numeric" })
          }
          tickLine={false}
          axisLine={{ stroke: CHART_COLORS.grid }}
          tick={chartTick}
          minTickGap={24}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={chartTick}
          width={56}
          tickFormatter={(value: number) => format.compact(value)}
        />
        <Tooltip
          cursor={{ stroke: CHART_COLORS.neutral, strokeDasharray: "3 3" }}
          contentStyle={{ ...chartTooltipStyle, direction }}
          labelFormatter={(label) =>
            typeof label === "string" ? longDay(label) : label
          }
          formatter={(value, name) => [
            money(Number(value ?? 0), currency),
            name === "primary" ? primaryName : secondaryName,
          ]}
        />
        <Area
          type="monotone"
          name="primary"
          dataKey="primary"
          stroke={CHART_COLORS.ember}
          fill={`url(#${gradientId})`}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          name="secondary"
          dataKey="secondary"
          stroke={CHART_COLORS.ink}
          fill="transparent"
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
