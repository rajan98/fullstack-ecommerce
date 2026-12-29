'use client';

/** Dashboard charts: sales over time and orders by status. Data is prepared on the server. */
import {
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '@/lib/money';

const money = (value: unknown) => formatMoney(Number(value), { hideZeroDecimals: true });
const AXIS = { fontSize: 12, fill: 'var(--muted-foreground)' };

export function SalesChart({ points }: { points: { label: string; sales: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260} initialDimension={{ width: 600, height: 260 }}>
      <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="label" tick={AXIS} tickLine={false} minTickGap={16} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={72} tickFormatter={money} />
        <Tooltip formatter={(value) => [money(value), 'Sales']} />
        <Line
          type="monotone"
          dataKey="sales"
          stroke="var(--brand-accent)"
          strokeWidth={2}
          dot={points.length <= 31}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function StatusDonut({
  slices,
}: {
  slices: { label: string; value: number; fill: string }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={200} initialDimension={{ width: 200, height: 200 }}>
      <PieChart>
        <Pie
          data={slices}
          dataKey="value"
          nameKey="label"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={2}
          isAnimationActive={false}
        />
        <Tooltip />
      </PieChart>
    </ResponsiveContainer>
  );
}
