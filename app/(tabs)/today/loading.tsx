import { Card } from "@/components/ui/card";

export default function TodayLoading() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Učitavanje">
      <Card className="h-44 animate-pulse" />
      <Card className="h-56 animate-pulse" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="h-40 animate-pulse" />
        <Card className="h-40 animate-pulse" />
      </div>
    </div>
  );
}
