"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, House, List, Plus, SlidersHorizontal, Users, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEstado } from "@/lib/store";
import { calc, hoje, mesDe, nomeMes, somaMes, type ContaPadrao, type Despesa, type Pagamento } from "@/lib/ranch";
import { ExpenseSheet, type ExpenseSheetState } from "./expense-sheet";
import { PaymentSheet } from "./payment-sheet";
import { Carregando, LoginScreen } from "./login";
import { PatrimonioView } from "./patrimonio";
import { AjustesView, DespesasView, InicioView, SociosView } from "./views";

type Aba = "inicio" | "despesas" | "socios" | "patrimonio" | "ajustes";

const TITULOS: Record<Aba, React.ReactNode> = {
  inicio: (
    <>
      Bom dia,
      <br />
      sócios do rancho
    </>
  ),
  despesas: "Despesas",
  socios: "Sócios",
  patrimonio: (
    <>
      Patrimônio
      <br />
      do rancho
    </>
  ),
  ajustes: "Ajustes",
};

export function RanchApp() {
  const { status } = useEstado();
  if (status === "iniciando" || status === "carregando") return <Carregando />;
  if (status === "sem-senha") return <LoginScreen />;
  return <Painel offline={status === "offline"} />;
}

function Painel({ offline }: { offline: boolean }) {
  const { dados } = useEstado();
  const [aba, setAba] = useState<Aba>("inicio");
  const [mes, setMes] = useState(() => mesDe(hoje()));
  const [sheet, setSheet] = useState<ExpenseSheetState>({ open: false });
  const [pagEdit, setPagEdit] = useState<Pagamento | null>(null);

  const c = useMemo(() => calc(mes, dados.despesas, dados.pagamentos), [mes, dados]);

  const irPara = (a: Aba) => {
    setAba(a);
    window.scrollTo(0, 0);
  };
  const nova = (padrao?: ContaPadrao) => setSheet({ open: true, padrao: padrao ?? null, despesa: null });
  const editar = (d: Despesa) => setSheet({ open: true, despesa: d });

  return (
    <div className="relative mx-auto min-h-screen max-w-[480px] bg-background px-[18px] pt-4 pb-[120px]">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-slab text-[38px] leading-[1.04] font-extrabold tracking-[-1px]">{TITULOS[aba]}</h1>
        <Image
          src="/logo.jpg"
          alt="Logo Ecomm-Ranch"
          width={60}
          height={60}
          priority
          className="size-[60px] shrink-0 rounded-full border-[3px] border-primary object-cover"
        />
      </header>

      {aba === "patrimonio" ? (
        <div className="mb-4" />
      ) : (
      <div className="mt-2.5 mb-4 flex items-center gap-1.5">
        <Button
          size="icon"
          variant="secondary"
          className="size-11 rounded-full"
          aria-label="Mês anterior"
          onClick={() => setMes((m) => somaMes(m, -1))}
        >
          <ChevronLeft className="size-5" />
        </Button>
        <span className="flex-1 text-center text-[15px] font-semibold">{nomeMes(mes)}</span>
        <Button
          size="icon"
          variant="secondary"
          className="size-11 rounded-full"
          aria-label="Próximo mês"
          onClick={() => setMes((m) => somaMes(m, 1))}
        >
          <ChevronRight className="size-5" />
        </Button>
      </div>
      )}

      {offline && (
        <div role="status" className="mb-3 rounded-2xl border border-dashed border-pale bg-card px-3 py-2.5 text-[13px] text-muted-foreground">
          Sem conexão com o banco — o que aparece pode estar desatualizado.
        </div>
      )}

      <main className="flex flex-col gap-3.5">
        {aba === "inicio" && (
          <InicioView c={c} dados={dados} mes={mes} onNova={nova} onEditar={editar} onVerTodas={() => irPara("despesas")} />
        )}
        {aba === "despesas" && <DespesasView c={c} onEditar={editar} />}
        {aba === "socios" && <SociosView c={c} mes={mes} onEditarPag={setPagEdit} />}
        {aba === "patrimonio" && <PatrimonioView bens={dados.patrimonio} />}
        {aba === "ajustes" && <AjustesView key={dados.orcamento} dados={dados} />}
      </main>

      <nav
        aria-label="Menu"
        className="fixed bottom-3.5 left-1/2 z-40 flex h-[72px] w-[min(452px,calc(100%-24px))] -translate-x-1/2 items-center justify-around gap-0.5 rounded-[26px] px-1.5 border bg-card shadow-[0_8px_24px_rgba(46,29,18,.14)]"
      >
        <NavBtn ativo={aba === "inicio"} onClick={() => irPara("inicio")} icon={House} label="Início" />
        <NavBtn ativo={aba === "despesas"} onClick={() => irPara("despesas")} icon={List} label="Despesas" />
        <button
          aria-label="Nova despesa"
          onClick={() => nova()}
          className="grid size-[52px] shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform hover:scale-105 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Plus className="size-[22px]" strokeWidth={2.4} />
        </button>
        <NavBtn ativo={aba === "socios"} onClick={() => irPara("socios")} icon={Users} label="Sócios" />
        <NavBtn ativo={aba === "patrimonio"} onClick={() => irPara("patrimonio")} icon={Warehouse} label="Patrimônio" />
        <NavBtn ativo={aba === "ajustes"} onClick={() => irPara("ajustes")} icon={SlidersHorizontal} label="Ajustes" />
      </nav>

      <ExpenseSheet
        state={sheet}
        mes={mes}
        onOpenChange={(open) => setSheet((s) => ({ ...s, open }))}
        onSaved={(m) => {
          setMes(m);
          irPara("despesas");
        }}
      />
      <PaymentSheet pagamento={pagEdit} onClose={() => setPagEdit(null)} />
    </div>
  );
}

function NavBtn({
  ativo,
  onClick,
  icon: Icon,
  label,
}: {
  ativo: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={ativo ? "page" : undefined}
      className={cn(
        "flex h-14 max-w-16 flex-1 flex-col items-center justify-center gap-[3px] rounded-[18px] text-[10.5px] font-semibold tracking-tight text-muted-foreground transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        ativo && "bg-accent text-primary"
      )}
    >
      <Icon className="size-[22px]" />
      {label}
    </button>
  );
}
