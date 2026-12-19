import { Card } from "@/components/ui/card";

export default function ReaderLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Učitavanje">
      <div className="h-16 rounded-2xl bg-secondary/70 animate-pulse" />
      <div className="h-11 rounded-full bg-secondary/60 animate-pulse" />
      <Card className="h-36 animate-pulse" />
      <Card className="h-36 animate-pulse" />
      <Card className="h-36 animate-pulse" />
    </div>
  );
}
