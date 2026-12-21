import { Card } from "@/components/ui/card";

export default function TodayLoading() {
  return (
    <div className="flex flex-col gap-3.5 sm:gap-4" aria-busy="true" aria-label="Učitavanje">
      <Card className="h-36 animate-pulse" />
      <Card className="h-52 animate-pulse" />
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
        <Card className="h-28 animate-pulse" />
        <Card className="h-28 animate-pulse" />
      </div>
    </div>
  );
}
