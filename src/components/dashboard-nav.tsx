"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  Activity,
  Building2,
  ChartColumn,
  House,
  LogOut,
  MapPin,
  MapPinned,
  Menu,
  PackageCheck,
  QrCode,
  RefreshCw,
  Route,
  ScrollText,
  Search,
  Settings,
  Truck,
  Users,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/(auth)/login/actions";
import { dbOffline } from "@/lib/bipagem/db-offline";
import { NexLogLogo } from "@/components/brand";
import type { Database } from "@/lib/types/database.types";

type Papel = Database["public"]["Tables"]["colaboradores"]["Row"]["papel"];
type Item = { href: string; label: string; icone: LucideIcon; papeis?: Papel[] };

const GESTAO: Papel[] = ["admin", "gerente"];
const ADMIN: Papel[] = ["admin"];

const GRUPOS: { titulo: string; itens: Item[] }[] = [
  {
    titulo: "Dia a dia",
    itens: [
      { href: "/", label: "Início", icone: House },
      { href: "/operacoes", label: "Operações", icone: PackageCheck },
      { href: "/pesquisa", label: "Pesquisa", icone: Search },
      { href: "/ferramentas/qrcode", label: "Etiquetas QR", icone: QrCode },
    ],
  },
  {
    titulo: "Acompanhamento",
    itens: [
      { href: "/dashboard", label: "Dashboard", icone: ChartColumn, papeis: GESTAO },
      { href: "/operacoes/ativas", label: "Operações ativas", icone: Activity, papeis: GESTAO },
      { href: "/auditoria", label: "Auditoria", icone: ScrollText, papeis: ADMIN },
    ],
  },
  {
    titulo: "Cadastros",
    itens: [
      { href: "/cadastros/motoristas", label: "Motoristas", icone: Truck, papeis: GESTAO },
      { href: "/cadastros/rotas", label: "Rotas", icone: Route, papeis: GESTAO },
      { href: "/cadastros/bairros", label: "Bairros", icone: MapPin, papeis: ADMIN },
      { href: "/cadastros/cidades", label: "Cidades", icone: MapPinned, papeis: ADMIN },
      { href: "/cadastros/galpoes", label: "Galpões", icone: Warehouse, papeis: ADMIN },
      { href: "/cadastros/transportadoras", label: "Transportadoras", icone: Building2, papeis: ADMIN },
      { href: "/cadastros/colaboradores", label: "Colaboradores", icone: Users, papeis: ADMIN },
      { href: "/cadastros/configuracoes", label: "Configurações", icone: Settings, papeis: ADMIN },
    ],
  },
];

const ATALHOS_CELULAR = ["/", "/operacoes", "/pesquisa", "/ferramentas/qrcode"];

/** O link mais específico vence: em /operacoes/ativas, "Operações" não acende junto. */
function linkAtivo(pathname: string, hrefs: string[]) {
  return hrefs
    .filter((h) => (h === "/" ? pathname === "/" : pathname === h || pathname.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length)[0];
}

export function DashboardNav({ papel, nome }: { papel: Papel | null; nome: string | null }) {
  const pathname = usePathname();
  const [menuAberto, setMenuAberto] = useState(false);
  const pendentes = useLiveQuery(
    () => dbOffline.fila.where("status").equals("pendente").count(),
    [],
    0
  );

  const grupos = GRUPOS.map((g) => ({
    ...g,
    itens: g.itens.filter((i) => !i.papeis || (papel && i.papeis.includes(papel))),
  })).filter((g) => g.itens.length > 0);
  const itens = grupos.flatMap((g) => g.itens);
  const ativo = linkAtivo(pathname, itens.map((i) => i.href));
  const atalhos = itens.filter((i) => ATALHOS_CELULAR.includes(i.href));

  const lista = (
    <div className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {grupos.map((g) => (
        <div key={g.titulo}>
          <p className="px-3 pb-1.5 text-xs font-medium text-white/50">{g.titulo}</p>
          <ul className="space-y-0.5">
            {g.itens.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  onClick={() => setMenuAberto(false)}
                  aria-current={i.href === ativo ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand lg:min-h-9",
                    i.href === ativo
                      ? "bg-brand font-semibold text-brand-ink"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <i.icone className="size-4.5 shrink-0" />
                  {i.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );

  const rodape = (
    <div className="flex items-center gap-2 border-t border-white/10 p-3">
      <div className="min-w-0 flex-1 px-3 text-sm">
        <p className="truncate font-medium text-white">{nome ?? "Minha conta"}</p>
        {papel && <p className="text-xs text-white/60 capitalize">{papel}</p>}
      </div>
      <form action={signOut}>
        <button
          type="submit"
          className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-white/75 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-brand lg:min-h-9"
        >
          <LogOut className="size-4" />
          Sair
        </button>
      </form>
    </div>
  );

  const avisoPendentes = pendentes > 0 && (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-2.5 py-1 text-xs font-medium text-orange-300">
      <RefreshCw className="size-3" />
      {pendentes} pendente{pendentes > 1 ? "s" : ""}
      <span className="sr-only"> de sincronização</span>
    </span>
  );

  return (
    <>
      {/* Computador: menu lateral fixo */}
      <nav
        aria-label="Menu principal"
        className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-brand-ink lg:flex"
      >
        <Link href="/" className="block px-6 pt-6 pb-3 text-white">
          <NexLogLogo className="h-9" />
          <span className="mt-1 block text-xs text-white/60">RotaScan</span>
        </Link>
        {avisoPendentes && <div className="px-5 pb-1">{avisoPendentes}</div>}
        {lista}
        {rodape}
      </nav>

      {/* Celular e tablet: topo com a marca, atalhos ao alcance do polegar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-brand-ink px-4 text-white lg:hidden">
        <Link href="/" className="flex items-center gap-3">
          <NexLogLogo className="h-7" />
          <span className="border-l border-white/20 pl-3 text-xs text-white/60">RotaScan</span>
        </Link>
        {avisoPendentes}
      </header>

      <nav
        aria-label="Atalhos"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {atalhos.map((i) => (
          <Link
            key={i.href}
            href={i.href}
            aria-current={i.href === ativo ? "page" : undefined}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] outline-none focus-visible:bg-muted",
              i.href === ativo ? "font-semibold text-foreground" : "text-muted-foreground"
            )}
          >
            <span className={cn("rounded-full px-4 py-1", i.href === ativo && "bg-brand text-brand-ink")}>
              <i.icone className="size-5" />
            </span>
            {i.href === "/ferramentas/qrcode" ? "Etiquetas" : i.label}
          </Link>
        ))}
        <DialogPrimitive.Root open={menuAberto} onOpenChange={setMenuAberto}>
          <DialogPrimitive.Trigger className="flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] text-muted-foreground outline-none focus-visible:bg-muted">
            <span className="px-4 py-1">
              <Menu className="size-5" />
            </span>
            Menu
          </DialogPrimitive.Trigger>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/50 duration-150 data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0" />
            <DialogPrimitive.Popup className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,88vw)] flex-col bg-brand-ink pb-[env(safe-area-inset-bottom)] outline-none duration-200 data-closed:animate-out data-closed:slide-out-to-right data-open:animate-in data-open:slide-in-from-right">
              <div className="flex h-14 items-center justify-between pr-2 pl-6 text-white">
                <DialogPrimitive.Title className="font-semibold">Menu</DialogPrimitive.Title>
                <DialogPrimitive.Close
                  aria-label="Fechar menu"
                  className="flex size-11 items-center justify-center rounded-lg outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <X className="size-5" />
                </DialogPrimitive.Close>
              </div>
              {lista}
              {rodape}
            </DialogPrimitive.Popup>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
      </nav>
    </>
  );
}
