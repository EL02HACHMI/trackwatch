"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type ChartPoint = {
  date: string;
  value: number;
};

export function HistoryChart({ data }: { data: ChartPoint[] }) {
  if (data.length === 0) {
    return <div className="grid h-64 place-items-center rounded border border-dashed border-border text-sm text-muted">Pas encore assez de valeurs pour afficher une courbe</div>;
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data}>
          <XAxis dataKey="date" />
          <YAxis width={42} />
          <Tooltip />
          <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={3} dot />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
