import { Card } from "@/components/ui/card";

export default function ReviewLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Učitavanje">
      <div className="h-16 rounded-2xl bg-secondary/70 animate-pulse" />
      <Card className="h-44 animate-pulse" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="h-36 animate-pulse" />
        <Card className="h-36 animate-pulse" />
      </div>
    </div>
  );
}
