import { cn } from "@/lib/utils";

// Logo NexLog redesenhado em vetor a partir da arte em Logo/.
// As letras usam currentColor: branco sobre carvão, carvão sobre claro.
const X_SETAS = [
  "M706 104L820 215L934 104",
  "M650 156L760 281L658 406",
  "M983 156L878 281L983 406",
  "M706 460L820 347L934 460",
];

export function NexLogLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="80 70 1660 470" role="img" aria-label="NexLog" className={cn("h-8 w-auto", className)}>
      <g fill="currentColor" fillRule="evenodd">
        <path d="M88 85H180L318 291V85H405V421H314L174 215V421H88Z" />
        <path d="M646 322H490C494 350 511 366 534 366C556 366 573 355 582 334L644 354C627 398 588 425 532 425C464 425 416 374 416 301C416 227 466 176 532 176C602 176 646 226 646 301ZM488 276H576C572 250 556 235 532 235C508 235 492 250 488 276Z" />
        <path d="M1026 84H1106V346H1232V420H1026Z" />
        <path d="M1353 175C1422 175 1473 228 1473 300C1473 372 1422 425 1353 425C1284 425 1233 372 1233 300C1233 228 1284 175 1353 175ZM1353 241C1323 241 1303 265 1303 299C1303 333 1323 356 1353 356C1383 356 1402 333 1402 299C1402 265 1383 241 1353 241Z" />
        <path d="M1656 180H1732V412C1732 490 1682 535 1604 535C1534 535 1488 500 1484 440L1556 431C1560 458 1577 473 1606 473C1638 473 1656 454 1656 420V394C1640 411 1618 421 1590 421C1528 421 1485 370 1485 298C1485 226 1528 176 1590 176C1618 176 1640 187 1656 205ZM1608 241C1578 241 1558 265 1558 299C1558 333 1578 356 1608 356C1638 356 1657 333 1657 299C1657 265 1638 241 1608 241Z" />
      </g>
      <g fill="none" stroke="var(--brand)" strokeWidth="56" strokeLinecap="round" strokeLinejoin="round">
        {X_SETAS.map((d) => <path key={d} d={d} />)}
      </g>
    </svg>
  );
}

/** Só o X do logo. Com `animado`, as quatro setas convergem uma vez ao carregar. */
export function NexLogX({ className, animado = false }: { className?: string; animado?: boolean }) {
  return (
    <svg viewBox="612 66 409 432" aria-hidden="true" className={className}>
      <g fill="none" stroke="var(--brand)" strokeWidth="56" strokeLinecap="round" strokeLinejoin="round">
        {X_SETAS.map((d, i) => (
          <path key={d} d={d} className={animado ? `x-seta x-seta-${i}` : undefined} />
        ))}
      </g>
    </svg>
  );
}
