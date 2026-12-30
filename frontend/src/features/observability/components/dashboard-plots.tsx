import { useTranslations } from "next-intl";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  CHART_COLORS,
  chartTick,
  chartTooltipStyle,
} from "@/features/insights/components/insight-kit";
import { useFormat } from "@/i18n/use-format";

export function TrafficPlot({
  data,
}: {
  data: { time: string; requests: number }[];
}) {
  const format = useFormat();
  const t = useTranslations("observability");
  const countTick = (value: number) => format.number(value);
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid
          strokeDasharray="3 4"
          vertical={false}
          stroke={CHART_COLORS.grid}
        />
        <XAxis
          dataKey="time"
          tick={chartTick}
          tickLine={false}
          axisLine={{ stroke: CHART_COLORS.grid }}
          minTickGap={40}
        />
        <YAxis
          allowDecimals={false}
          tick={chartTick}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={countTick}
        />
        <Tooltip
          contentStyle={chartTooltipStyle}
          formatter={(value) => format.number(value)}
        />
        <Area
          name={t("dashboard.traffic.series")}
          type="monotone"
          dataKey="requests"
          stroke={CHART_COLORS.ember}
          fill={CHART_COLORS.emberSoft}
          fillOpacity={0.45}
          strokeWidth={2}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ResourcePlot({
  data,
}: {
  data: { time: string; cpu: number; memory: number; disk: number }[];
}) {
  const format = useFormat();
  const t = useTranslations("observability");
  const percentTick = (value: number) => format.percentPoints(value, 0);
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid
          strokeDasharray="3 4"
          vertical={false}
          stroke={CHART_COLORS.grid}
        />
        <XAxis
          dataKey="time"
          tick={chartTick}
          tickLine={false}
          axisLine={{ stroke: CHART_COLORS.grid }}
        />
        <YAxis
          domain={[0, 100]}
          tickFormatter={percentTick}
          tick={chartTick}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip
          contentStyle={chartTooltipStyle}
          formatter={(value) => format.percentPoints(value, 1)}
        />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
        <Area
          name={t("dashboard.host.cpu")}
          type="monotone"
          dataKey="cpu"
          stroke={CHART_COLORS.ember}
          fill={CHART_COLORS.emberSoft}
          fillOpacity={0.3}
          isAnimationActive={false}
        />
        <Area
          name={t("dashboard.host.memory")}
          type="monotone"
          dataKey="memory"
          stroke={CHART_COLORS.ink}
          strokeDasharray="5 4"
          fill="transparent"
          isAnimationActive={false}
        />
        <Area
          name={t("dashboard.host.disk")}
          type="monotone"
          dataKey="disk"
          stroke={CHART_COLORS.neutral}
          strokeDasharray="2 3"
          fill="transparent"
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function PathPlot({
  data,
}: {
  data: { path: string; count: number }[];
}) {
  const format = useFormat();
  const t = useTranslations("observability");
  const countTick = (value: number) => format.number(value);
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={240}>
      <BarChart
        data={data.slice(0, 8)}
        layout="vertical"
        margin={{ left: 8, right: 24 }}
      >
        <CartesianGrid
          strokeDasharray="3 4"
          horizontal={false}
          stroke={CHART_COLORS.grid}
        />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={chartTick}
          tickLine={false}
          axisLine={false}
          tickFormatter={countTick}
        />
        <YAxis
          dataKey="path"
          type="category"
          width={180}
          tick={{ ...chartTick, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={chartTooltipStyle}
          cursor={{ fill: "rgb(18 18 17 / 0.04)" }}
          formatter={(value) => format.number(value)}
        />
        <Bar
          name={t("dashboard.paths.series")}
          dataKey="count"
          fill={CHART_COLORS.ember}
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
