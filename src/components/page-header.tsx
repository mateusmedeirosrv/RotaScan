import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function PageHeader({
  title,
  description,
  action,
  voltar,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  voltar?: { href: string; label: string };
}) {
  return (
    <div className="space-y-2">
      {voltar && (
        <Link
          href={voltar.href}
          className="-ml-1 inline-flex min-h-9 items-center gap-1 rounded-md pr-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          {voltar.label}
        </Link>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-[1.75rem]">{title}</h1>
          {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}
