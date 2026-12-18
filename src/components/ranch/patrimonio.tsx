"use client";

import { useState } from "react";
import { Anchor, Armchair, Car, Home, Package, PawPrint, Plus, Wrench, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { db } from "@/lib/store";
import { CATEGORIAS, SOCIOS, brl, fmtNum, num, type Bem, type Categoria } from "@/lib/ranch";
import { Campo } from "./expense-sheet";
import { Vazio } from "./expense-item";

const ICONE_CAT: Record<Categoria, LucideIcon> = {
  Imóvel: Home,
  Veículo: Car,
  Embarcação: Anchor,
  Equipamento: Wrench,
  Móveis: Armchair,
  Animais: PawPrint,
  Outros: Package,
};

const dataLonga = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export function PatrimonioView({ bens }: { bens: Bem[] }) {
  const [filtro, setFiltro] = useState<"todos" | Categoria>("todos");
  const [edit, setEdit] = useState<{ open: boolean; bem: Bem | null }>({ open: false, bem: null });

  const total = bens.reduce((s, b) => s + b.valor, 0);
  const presentes = CATEGORIAS.filter((c) => bens.some((b) => b.categoria === c));
  const porCat = presentes
    .map((c) => ({ c, v: bens.filter((b) => b.categoria === c).reduce((s, b) => s + b.valor, 0) }))
    .sort((a, b) => b.v - a.v);
  const lista = [...bens]
    .filter((b) => filtro === "todos" || b.categoria === filtro)
    .sort((a, b) => b.valor - a.valor);

  return (
    <>
      <Card className="gap-0 rounded-[26px] border-0 bg-foreground p-5 text-background shadow-none">
        <small className="block text-xs text-pale">Patrimônio total</small>
        <div className="text-[34px] font-bold tracking-tight">{brl(total)}</div>
        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <div>
            <div className="text-lg font-bold text-gold">{brl(total / SOCIOS.length)}</div>
            <small className="text-xs text-pale">Parte de cada sócio (1/3)</small>
          </div>
          <div className="border-l border-line-dark pl-3">
            <div className="text-lg font-bold">{bens.length}</div>
            <small className="text-xs text-pale">{bens.length === 1 ? "Bem cadastrado" : "Bens cadastrados"}</small>
          </div>
        </div>
        {porCat.length > 0 && total > 0 && (
          <div className="mt-4 flex flex-col gap-2">
            {porCat.map(({ c, v }) => (
              <div key={c} className="text-xs">
                <div className="mb-1 flex justify-between text-pale">
                  <span>{c}</span>
                  <span>{brl(v)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line-dark">
                  <i className="block h-full rounded-full bg-gold" style={{ width: `${(v / total) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <button
        onClick={() => setEdit({ open: true, bem: null })}
        className="flex w-full items-center justify-between gap-3 rounded-[22px] bg-primary px-5 py-[18px] text-left text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <span>
          <b className="block font-slab text-xl">Adicionar bem</b>
          <small className="text-xs">Imóvel, barco, veículo, equipamento…</small>
        </span>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground">
          <Plus className="size-5 text-background" />
        </span>
      </button>

      {presentes.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoria">
          {(["todos", ...presentes] as const).map((f) => (
            <Button
              key={f}
              variant="secondary"
              aria-pressed={filtro === f}
              onClick={() => setFiltro(f)}
              className={cn(
                "h-11 rounded-full px-4 text-[13px] font-semibold",
                filtro === f && "bg-foreground text-background hover:bg-foreground/90"
              )}
            >
              {f === "todos" ? "Todos" : f}
            </Button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {lista.length ? (
          lista.map((b) => {
            const Icon = ICONE_CAT[b.categoria] ?? Package;
            return (
              <button
                key={b.id}
                onClick={() => setEdit({ open: true, bem: b })}
                className="flex w-full items-center gap-3 rounded-[20px] border bg-card px-4 py-3.5 text-left transition-colors hover:bg-accent/40"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block text-[11px] font-bold tracking-wide text-primary uppercase">{b.categoria}</span>
                  <span className="block font-semibold">{b.nome}</span>
                  <span className="block text-xs text-muted-foreground">
                    {brl(b.valor / SOCIOS.length)} por sócio
                    {b.data ? ` · desde ${dataLonga(b.data)}` : ""}
                  </span>
                  {b.obs && <span className="mt-0.5 block text-xs text-muted-foreground">{b.obs}</span>}
                </span>
                <span className="font-bold whitespace-nowrap">{brl(b.valor)}</span>
              </button>
            );
          })
        ) : (
          <Vazio>Nenhum bem cadastrado ainda. Toque em “Adicionar bem”.</Vazio>
        )}
      </div>

      <Sheet open={edit.open} onOpenChange={(o) => setEdit((e) => ({ ...e, open: o }))}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[94vh] max-w-[480px] overflow-y-auto rounded-t-[28px] border-0 bg-background"
        >
          {edit.open && (
            <BemForm key={edit.bem?.id ?? "novo"} bem={edit.bem} onClose={() => setEdit({ open: false, bem: null })} />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function BemForm({ bem, onClose }: { bem: Bem | null; onClose: () => void }) {
  const [nome, setNome] = useState(bem?.nome ?? "");
  const [categoria, setCategoria] = useState<Categoria>(bem?.categoria ?? "Equipamento");
  const [valor, setValor] = useState(bem ? fmtNum(bem.valor) || "0,00" : "");
  const [data, setData] = useState(bem?.data ?? "");
  const [obs, setObs] = useState(bem?.obs ?? "");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const n = nome.trim();
    const v = num(valor);
    if (!n) return setErro("Dê um nome ao bem.");
    if (v < 0 || !valor.trim()) return setErro("Informe o valor do bem.");
    setErro("");
    setSalvando(true);
    const ok = await db.salvarBem({ id: bem?.id, nome: n, categoria, valor: v, data: data || null, obs: obs.trim() || null });
    setSalvando(false);
    if (!ok) return;
    toast(bem ? "Bem atualizado." : "Bem cadastrado.");
    onClose();
  }

  async function excluir() {
    if (!bem) return;
    if (!confirmDel) return setConfirmDel(true);
    if (!(await db.excluirBem(bem.id))) return;
    toast("Bem excluído.");
    onClose();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4 px-5 pt-5 pb-7">
      <SheetHeader className="p-0">
        <SheetTitle className="font-slab text-[26px] font-bold">{bem ? "Editar bem" : "Novo bem"}</SheetTitle>
        <SheetDescription className="text-[13px]">Cada sócio tem 1/3 do valor.</SheetDescription>
      </SheetHeader>
      <Campo id="bNome" label="Nome">
        <Input id="bNome" maxLength={80} placeholder="Ex.: Lancha, trator, casa da sede" className="campo" value={nome} onChange={(e) => setNome(e.target.value)} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo id="bCat" label="Categoria">
          <Select value={categoria} onValueChange={(v) => setCategoria(v as Categoria)}>
            <SelectTrigger id="bCat" className="campo w-full data-[size=default]:h-[50px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card">
              {CATEGORIAS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo id="bValor" label="Valor (R$)">
          <Input id="bValor" inputMode="decimal" placeholder="0,00" className="campo" value={valor} onChange={(e) => setValor(e.target.value)} />
        </Campo>
      </div>
      <Campo id="bData" label="Data de aquisição (opcional)">
        <Input id="bData" type="date" className="campo" value={data} onChange={(e) => setData(e.target.value)} />
      </Campo>
      <Campo id="bObs" label="Observação (opcional)">
        <Input id="bObs" maxLength={200} placeholder="Ex.: motor revisado em 2026" className="campo" value={obs} onChange={(e) => setObs(e.target.value)} />
      </Campo>
      <div className="rounded-2xl border border-dashed border-[#B88A5C] bg-card px-3.5 py-3 text-[13px] text-muted-foreground">
        Parte de cada sócio: <b className="text-foreground">{brl(num(valor) / SOCIOS.length)}</b>
      </div>
      {erro && <p className="text-[13px] font-semibold text-destructive">{erro}</p>}
      <Button type="submit" disabled={salvando} className="h-auto rounded-[18px] py-4 text-base font-bold">
        {salvando ? "Salvando…" : "Salvar bem"}
      </Button>
      {bem && (
        <Button
          type="button"
          variant="outline"
          onClick={excluir}
          className="h-auto rounded-2xl border-[#E2B4A8] bg-transparent py-3 font-semibold text-destructive hover:bg-destructive/5 hover:text-destructive"
        >
          {confirmDel ? "Toque de novo para confirmar" : "Excluir bem"}
        </Button>
      )}
    </form>
  );
}
