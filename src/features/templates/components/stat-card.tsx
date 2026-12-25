import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";

export function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <Card>
      <p className="text-caption text-muted">{label}</p>
      <p className="mt-1 text-h2 font-bold text-ink tabular-nums sm:text-h1">{formatNumber(value)}</p>
    </Card>
  );
}
