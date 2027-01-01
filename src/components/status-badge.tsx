import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TOM = {
  ativo: { caixa: "bg-green-50 text-green-800", ponto: "bg-green-600" },
  andamento: { caixa: "bg-orange-50 text-brand-deep", ponto: "bg-brand" },
  neutro: { caixa: "bg-muted text-muted-foreground", ponto: "bg-muted-foreground/60" },
} as const;

export function StatusBadge({ tom, children }: { tom: keyof typeof TOM; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        TOM[tom].caixa
      )}
    >
      <span className={cn("size-1.5 rounded-full", TOM[tom].ponto)} />
      {children}
    </span>
  );
}
