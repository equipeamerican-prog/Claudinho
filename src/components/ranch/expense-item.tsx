import { brl, dataBR, quem, type Despesa } from "@/lib/ranch";

export function ExpenseItem({ d, onClick }: { d: Despesa; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="block w-full rounded-[20px] border bg-card px-4 py-3.5 text-left transition-colors hover:bg-accent/40 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="text-[11px] font-bold tracking-wide text-primary uppercase">
        {d.tipo === "fixa" ? "Fixa" : "Extraordinária"}
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2.5">
        <div className="text-base font-semibold">{d.desc}</div>
        <div className="font-bold whitespace-nowrap">{brl(d.valor)}</div>
      </div>
      <div className="mt-1 text-xs text-muted-foreground">
        Pago por {quem(d)} · {dataBR(d.data)} · {brl(d.valor / 3)} por sócio
      </div>
    </button>
  );
}

export function Vazio({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[20px] border border-dashed border-pale px-3 py-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}
