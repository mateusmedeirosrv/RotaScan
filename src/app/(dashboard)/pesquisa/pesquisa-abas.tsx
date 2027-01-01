import Link from "next/link";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "bipagens", href: "/pesquisa", label: "Bipagens" },
  { id: "importacao", href: "/pesquisa/importacao", label: "Entregas de Importação" },
] as const;

export function PesquisaAbas({ ativa }: { ativa: (typeof ABAS)[number]["id"] }) {
  return (
    <nav aria-label="Tipo de pesquisa" className="flex gap-1 overflow-x-auto border-b">
      {ABAS.map((aba) => (
        <Link
          key={aba.id}
          href={aba.href}
          aria-current={aba.id === ativa ? "page" : undefined}
          className={cn(
            "-mb-px flex min-h-11 items-center border-b-2 px-3 text-sm whitespace-nowrap",
            aba.id === ativa
              ? "border-primary font-semibold"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {aba.label}
        </Link>
      ))}
    </nav>
  );
}
