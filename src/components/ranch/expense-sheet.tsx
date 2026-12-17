"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { db } from "@/lib/store";
import {
  PADRAO,
  SOCIOS,
  brl,
  diaPadrao,
  fmtNum,
  hoje,
  mesDe,
  norm,
  num,
  type ContaPadrao,
  type Despesa,
  type Socio,
  type Tipo,
} from "@/lib/ranch";
import { ICONES } from "./icons";

export interface ExpenseSheetState {
  open: boolean;
  despesa?: Despesa | null;
  padrao?: ContaPadrao | null;
}

export function ExpenseSheet({
  state,
  mes,
  onOpenChange,
  onSaved,
}: {
  state: ExpenseSheetState;
  mes: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (mes: string) => void;
}) {
  return (
    <Sheet open={state.open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[94vh] max-w-[480px] gap-0 overflow-y-auto rounded-t-[28px] border-0 bg-background"
      >
        {state.open && (
          <ExpenseForm
            key={state.despesa?.id ?? state.padrao ?? "nova"}
            despesa={state.despesa ?? null}
            padraoInicial={state.padrao ?? null}
            mes={mes}
            onDone={(m) => {
              onOpenChange(false);
              onSaved(m);
            }}
            onDeleted={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ExpenseForm({
  despesa: d,
  padraoInicial,
  mes,
  onDone,
  onDeleted,
}: {
  despesa: Despesa | null;
  padraoInicial: ContaPadrao | null;
  mes: string;
  onDone: (mes: string) => void;
  onDeleted: () => void;
}) {
  const [padrao, setPadrao] = useState<ContaPadrao | null>(d ? d.padrao ?? null : padraoInicial);
  const [desc, setDesc] = useState(d ? d.desc : padraoInicial ?? "");
  const [valor, setValor] = useState(d ? fmtNum(d.valor) : "");
  const [data, setData] = useState(d ? d.data : diaPadrao(mes));
  const [tipo, setTipo] = useState<Tipo>(d ? d.tipo : padraoInicial ? "fixa" : "extra");
  const [pag, setPag] = useState<Socio>(d ? d.pag : "Matheus");
  const [multi, setMulti] = useState(!!d?.pagos);
  const [mp, setMp] = useState<Record<Socio, string>>(() => {
    const o = {} as Record<Socio, string>;
    SOCIOS.forEach((n) => (o[n] = d?.pagos ? fmtNum(d.pagos[n]) : ""));
    return o;
  });
  const [erro, setErro] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const v = num(valor);
  const somaMp = SOCIOS.reduce((s, n) => s + num(mp[n]), 0);
  const dif = Math.round((v - somaMp) * 100) / 100;

  function toggleMulti() {
    const on = !multi;
    if (on && SOCIOS.every((n) => !mp[n]) && v > 0) setMp((m) => ({ ...m, [pag]: fmtNum(v) }));
    setMulti(on);
  }

  function dividirIgual() {
    if (v <= 0) return;
    const c = Math.floor((v / 3) * 100) / 100;
    const resto = Math.round((v - c * 3) * 100) / 100;
    const o = {} as Record<Socio, string>;
    SOCIOS.forEach((n, i) => (o[n] = fmtNum(i === 0 ? c + resto : c)));
    setMp(o);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const descT = desc.trim();
    if (!descT || v <= 0) return setErro("Preencha a descrição e um valor maior que zero.");
    let pagador: Socio = pag;
    let pagos: Partial<Record<Socio, number>> | null = null;
    if (multi) {
      const o: Partial<Record<Socio, number>> = {};
      let t = 0;
      for (const n of SOCIOS) {
        const x = num(mp[n]);
        if (x > 0) {
          o[n] = x;
          t += x;
        }
      }
      if (Math.abs(t - v) >= 0.01)
        return setErro(
          `A soma do que cada um pagou (${brl(t)}) precisa ser igual ao valor da despesa (${brl(v)}).`
        );
      const ks = (Object.keys(o) as Socio[]).sort((a, b) => o[b]! - o[a]!);
      pagador = ks[0];
      if (ks.length > 1) pagos = o;
    }
    const dt = data || hoje();
    setErro("");
    setSalvando(true);
    const ok = await db.salvarDespesa({
      id: d?.id,
      desc: descT,
      valor: v,
      tipo,
      pag: pagador,
      pagos,
      data: dt,
      mes: mesDe(dt),
      padrao: padrao && tipo === "fixa" ? padrao : null,
      fixaId: d?.fixaId ?? null,
    });
    setSalvando(false);
    if (!ok) return;
    toast(d ? "Despesa atualizada." : "Despesa lançada.");
    onDone(mesDe(dt));
  }

  async function excluir() {
    if (!d) return;
    if (!confirmDel) return setConfirmDel(true);
    if (!(await db.excluirDespesa(d.id))) return;
    toast("Despesa excluída.");
    onDeleted();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4 px-5 pt-5 pb-7">
      <SheetHeader className="p-0">
        <SheetTitle className="font-slab text-[26px] font-bold">
          {d ? "Editar despesa" : "Nova despesa"}
        </SheetTitle>
        <SheetDescription className="sr-only">Preencha os dados da despesa.</SheetDescription>
      </SheetHeader>

      {!d && (
        <Select
          value={padrao ?? ""}
          onValueChange={(val) => {
            const p = val as ContaPadrao;
            setPadrao(p);
            setDesc(p);
            setTipo("fixa");
          }}
        >
          <SelectTrigger className="h-[50px] w-full rounded-2xl border-pale bg-card px-4 text-[15px] font-semibold">
            <SelectValue placeholder="Escolher conta padrão" />
          </SelectTrigger>
          <SelectContent className="rounded-2xl bg-card">
            {PADRAO.map((n) => {
              const Icon = ICONES[n];
              return (
                <SelectItem key={n} value={n} className="min-h-12 text-[15px] font-semibold">
                  <span className="grid size-8 place-items-center rounded-[10px] bg-secondary text-primary">
                    <Icon className="size-[18px] text-primary" />
                  </span>
                  {n}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      )}

      <Campo id="dDesc" label="Descrição">
        <Input
          id="dDesc"
          value={desc}
          maxLength={80}
          placeholder="Ex.: Conserto da cerca"
          className="campo"
          onChange={(e) => {
            setDesc(e.target.value);
            if (padrao && norm(e.target.value) !== norm(padrao)) setPadrao(null);
          }}
        />
      </Campo>

      <div className="grid grid-cols-2 gap-3">
        <Campo id="dValor" label="Valor (R$)">
          <Input
            id="dValor"
            inputMode="decimal"
            placeholder="0,00"
            className="campo"
            value={valor}
            autoFocus={!!padraoInicial}
            onChange={(e) => setValor(e.target.value)}
          />
        </Campo>
        <Campo id="dData" label="Data">
          <Input id="dData" type="date" className="campo" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Tipo</span>
        <ToggleGroup
          type="single"
          value={tipo}
          onValueChange={(x) => x && setTipo(x as Tipo)}
          className="grid-cols-2"
        >
          <ToggleGroupItem value="fixa">Despesa fixa</ToggleGroupItem>
          <ToggleGroupItem value="extra">Extraordinária</ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold">Quem pagou</span>
        <ToggleGroup
          type="single"
          value={multi ? "" : pag}
          onValueChange={(x) => {
            if (!x) return;
            setPag(x as Socio);
            setMulti(false);
          }}
          className="grid-cols-3"
        >
          {SOCIOS.map((n) => (
            <ToggleGroupItem key={n} value={n}>
              {n}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <Button
        type="button"
        variant="outline"
        aria-expanded={multi}
        onClick={toggleMulti}
        className={cn(
          "min-h-[46px] rounded-2xl border-dashed border-[#B88A5C] bg-transparent font-semibold text-primary hover:bg-accent",
          multi && "border-solid border-foreground bg-foreground text-background hover:bg-foreground/90 hover:text-background"
        )}
      >
        <Users className="size-[18px]" />
        {multi ? "Só um sócio pagou" : "Mais de um sócio pagou"}
      </Button>

      {multi && (
        <div className="flex flex-col gap-2 rounded-2xl border bg-card p-3">
          <div className="grid grid-cols-3 gap-2">
            {SOCIOS.map((n) => (
              <Campo key={n} id={`mp${n}`} label={n}>
                <Input
                  id={`mp${n}`}
                  inputMode="decimal"
                  placeholder="0,00"
                  className="campo h-[46px] px-2.5"
                  value={mp[n]}
                  onChange={(e) => setMp((m) => ({ ...m, [n]: e.target.value }))}
                />
              </Campo>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "text-[13px] font-semibold",
                v <= 0 ? "text-muted-foreground" : Math.abs(dif) < 0.01 ? "text-ok" : "text-destructive"
              )}
            >
              {v <= 0
                ? "Digite primeiro o valor da despesa"
                : Math.abs(dif) < 0.01
                  ? "Soma confere ✓"
                  : dif > 0
                    ? `Falta ${brl(dif)}`
                    : `Passou ${brl(-dif)}`}
            </span>
            <Button type="button" variant="link" className="h-auto px-0 py-2 font-semibold" onClick={dividirIgual}>
              Dividir igualmente
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-dashed border-[#B88A5C] bg-card px-3.5 py-3 text-[13px] text-muted-foreground">
        Dividido entre Matheus, Samuel e Juninho:{" "}
        <b className="text-foreground">{brl(v / 3)}</b> para cada um.
      </div>

      {erro && <p className="text-[13px] font-semibold text-destructive">{erro}</p>}

      <Button type="submit" disabled={salvando} className="h-auto rounded-[18px] py-4 text-base font-bold">
        {salvando ? "Salvando…" : "Salvar despesa"}
      </Button>
      {d && (
        <Button
          type="button"
          variant="outline"
          onClick={excluir}
          className="h-auto rounded-2xl border-[#E2B4A8] bg-transparent py-3 font-semibold text-destructive hover:bg-destructive/5 hover:text-destructive"
        >
          {confirmDel ? "Toque de novo para confirmar" : "Excluir despesa"}
        </Button>
      )}
    </form>
  );
}

export function Campo({
  id,
  label,
  children,
  className,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </Label>
      {children}
    </div>
  );
}
