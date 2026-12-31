import Link from "next/link";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "bipagens", href: "/pesquisa", label: "Bipagens" },
  { id: "importacao", href: "/pesquisa/importacao", label: "Entregas de Importação" },
] as const;

export function PesquisaAbas({ ativa }: { ativa: (typeof ABAS)[number]["id"] }) {
  return (
    <nav aria-label="Tipo de pesquisa" className="flex gap-1 border-b">
      {ABAS.map((aba) => (
        <Link
          key={aba.id}
          href={aba.href}
          aria-current={aba.id === ativa ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 py-2 text-sm",
            aba.id === ativa
              ? "border-primary font-medium"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {aba.label}
        </Link>
      ))}
    </nav>
  );
}
