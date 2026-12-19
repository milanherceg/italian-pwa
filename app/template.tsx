import * as React from "react";

export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="route-fade-in">{children}</div>;
}
