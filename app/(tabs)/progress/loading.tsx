import { Card } from "@/components/ui/card";

export default function ProgressLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Učitavanje">
      <div className="h-14 rounded-2xl bg-secondary/70 animate-pulse" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="h-24 animate-pulse" />
        <Card className="h-24 animate-pulse" />
        <Card className="h-24 animate-pulse" />
        <Card className="h-24 animate-pulse" />
      </div>
      <Card className="h-64 animate-pulse" />
      <Card className="h-36 animate-pulse" />
    </div>
  );
}
