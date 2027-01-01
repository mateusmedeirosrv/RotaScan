"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Filtros ficam recolhidos para a lista aparecer primeiro; o botão mostra quantos estão em uso. */
export function FiltrosRecolhiveis({
  ativos,
  rotulo = "Filtros",
  children,
}: {
  ativos: number;
  rotulo?: string;
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <div>
      <Button
        type="button"
        variant="outline"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((a) => !a)}
      >
        <SlidersHorizontal />
        {rotulo}
        {ativos > 0 && (
          <span className="rounded-full bg-brand px-1.5 text-xs font-bold text-brand-ink">{ativos}</span>
        )}
        <ChevronDown className={cn("transition-transform", aberto && "rotate-180")} />
      </Button>
      <div id={id} hidden={!aberto} className="pt-4">
        {children}
      </div>
    </div>
  );
}
