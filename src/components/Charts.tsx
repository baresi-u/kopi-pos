'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { rupiah } from '@/lib/format';

const COLORS = ['#a8703f', '#2563eb', '#16a34a', '#db2777', '#7c3aed', '#0891b2', '#ca8a04', '#dc2626'];

const short = (n: number) => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}jt` : n >= 1e3 ? `${Math.round(n / 1e3)}rb` : String(n));

type Series = { key: string; name: string };
type Row = Record<string, number | string>;

export function SalesChart({
  title,
  data,
  series,
  kind,
  unit = 'rupiah',
}: {
  title: string;
  data: Row[];
  series: Series[];
  kind: 'line' | 'bar';
  unit?: 'rupiah' | 'qty';
}) {
  const common = {
    data,
    margin: { top: 8, right: 8, left: 0, bottom: 0 },
  };
  // Recharts 2 tidak membaca elemen di dalam <Fragment>, jadi sumbu dikirim sebagai array.
  const axes = [
    <CartesianGrid key="grid" strokeDasharray="3 3" stroke="#e7e5e4" />,
    <XAxis key="x" dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={16} />,
    <YAxis key="y" tick={{ fontSize: 11 }} tickFormatter={unit === 'rupiah' ? short : undefined} width={48} />,
    <Tooltip key="tip" formatter={(v) => (unit === 'rupiah' ? rupiah(Number(v)) : `${Number(v)} pcs`)} />,
    ...(series.length > 1 ? [<Legend key="legend" wrapperStyle={{ fontSize: 12 }} />] : []),
  ];
  return (
    <div className="card">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {kind === 'line' ? (
            <LineChart {...common}>
              {axes}
              {series.map((s, i) => (
                <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          ) : (
            <BarChart {...common}>
              {axes}
              {series.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.name} fill={COLORS[i % COLORS.length]} radius={[3, 3, 0, 0]} />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
