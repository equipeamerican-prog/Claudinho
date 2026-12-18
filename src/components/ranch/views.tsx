"use client";

import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { db, sair, trocarSenha, type Dados } from "@/lib/store";
import {
  PADRAO,
  brl,
  calc,
  dataBR,
  diaPadrao,
  ehPadrao,
  fmtNum,
  hoje,
  nomeMes,
  num,
  quem,
  type Acerto,
  type ContaPadrao,
  type Despesa,
  type Pagamento,
  type Socio,
  type Tipo,
} from "@/lib/ranch";
import { ComprovantesCard } from "./comprovantes";
import { Campo } from "./expense-sheet";
import { ExpenseItem, Vazio } from "./expense-item";
import { ICONES } from "./icons";
import { SocioSelect } from "./payment-sheet";

type C = ReturnType<typeof calc>;
const titulo2 = "text-base font-bold";

/* ───────────── Início ───────────── */
export function InicioView({
  c,
  dados,
  mes,
  onNova,
  onEditar,
  onVerTodas,
}: {
  c: C;
  dados: Dados;
  mes: string;
  onNova: (padrao?: ContaPadrao) => void;
  onEditar: (d: Despesa) => void;
  onVerTodas: () => void;
}) {
  const pct = dados.orcamento > 0 ? Math.round((c.total / dados.orcamento) * 100) : 0;
  const faltam = dados.fixas.filter((f) => !c.ds.some((d) => d.fixaId === f.id));
  const cps = PADRAO.map((n) => ({ n, d: c.ds.filter((d) => ehPadrao(d, n)) }));
  const mesCurto = nomeMes(mes).split(" ")[0].toLowerCase();

  async function lancarFixas() {
    const dia = diaPadrao(mes);
    for (const f of faltam) {
      const ok = await db.salvarDespesa({ desc: f.desc, valor: f.valor, tipo: "fixa", pag: f.pag, data: dia, mes, fixaId: f.id });
      if (!ok) return;
    }
    toast("Despesas fixas lançadas.");
  }

  return (
    <>
      <Card className="gap-0 rounded-[26px] border-0 bg-foreground p-5 text-background shadow-none">
        <small className="block text-xs text-pale">Total do mês</small>
        <div className="text-[34px] font-bold tracking-tight">{brl(c.total)}</div>
        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <div>
            <div className="text-lg font-bold">{brl(c.fixas)}</div>
            <small className="text-xs text-pale">Despesas fixas</small>
          </div>
          <div className="border-l border-line-dark pl-3">
            <div className="text-lg font-bold text-gold">{brl(c.total - c.fixas)}</div>
            <small className="text-xs text-pale">Extraordinárias</small>
          </div>
        </div>
        <Progress
          value={Math.min(100, pct)}
          className="mt-4 h-1.5 bg-line-dark"
          indicatorClassName={cn("rounded-full", pct > 100 ? "bg-[#E86A4A]" : "bg-gold")}
        />
        <div className="mt-2.5 flex justify-between text-xs text-pale">
          <span>
            Orçamento usado: {pct}%{pct > 100 && " (estourou)"}
          </span>
          <span>de {brl(dados.orcamento)}</span>
        </div>
      </Card>

      <button
        onClick={() => onNova()}
        className="flex w-full items-center justify-between gap-3 rounded-[22px] bg-primary px-5 py-[18px] text-left text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <span>
          <b className="block font-slab text-xl">Lançar despesa</b>
          <small className="text-xs">Fixa ou extraordinária, dividida em 3</small>
        </span>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground">
          <ArrowRight className="size-5 text-background" />
        </span>
      </button>

      {faltam.length > 0 && (
        <Button variant="secondary" className="h-auto rounded-2xl py-3.5 font-semibold" onClick={lancarFixas}>
          Lançar {faltam.length} despesa{faltam.length > 1 ? "s" : ""} fixa{faltam.length > 1 ? "s" : ""} de {mesCurto}
        </Button>
      )}

      <Card className="gap-0 rounded-[20px] p-4 shadow-none">
        <div className="flex items-center justify-between">
          <h2 className={titulo2}>Contas do mês</h2>
          <span className="text-[13px] font-semibold text-muted-foreground">
            {cps.filter((x) => x.d.length).length} de {PADRAO.length} lançadas
          </span>
        </div>
        <div className="mt-1.5 flex flex-col">
          {cps.map((x, i) => {
            const Icon = ICONES[x.n];
            const lancada = x.d.length > 0;
            return (
              <div key={x.n} className={cn("flex items-center gap-3 py-2.5", i > 0 && "border-t")}>
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-xl",
                    lancada ? "bg-foreground text-gold" : "bg-secondary text-primary"
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <div className="flex-1">
                  <div className="font-semibold">{x.n}</div>
                  <div className="text-xs text-muted-foreground">
                    {lancada ? `Paga por ${quem(x.d[0])} · ${dataBR(x.d[0].data)}` : "Ainda não lançada"}
                  </div>
                </div>
                {lancada ? (
                  <div className="font-bold">{brl(x.d.reduce((s, d) => s + d.valor, 0))}</div>
                ) : (
                  <Button size="sm" className="min-h-10 rounded-xl px-3.5 font-bold" onClick={() => onNova(x.n)}>
                    Lançar
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Card className="gap-0 rounded-[20px] p-4 shadow-none">
          <div className="text-[22px] font-bold">{brl(c.cota)}</div>
          <div className="mt-1 text-xs text-muted-foreground">Cota por sócio</div>
        </Card>
        <Card className="gap-0 rounded-[20px] border-0 bg-foreground p-4 shadow-none">
          <div className="text-[22px] font-bold text-gold">{c.ds.length}</div>
          <div className="mt-1 text-xs text-pale">Lançamentos no mês</div>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <h2 className={titulo2}>Últimas despesas</h2>
        <Button variant="link" className="px-0 font-semibold" onClick={onVerTodas}>
          Ver todas
        </Button>
      </div>
      <div className="flex flex-col gap-2.5">
        {c.ds.length ? (
          c.ds.slice(0, 4).map((d) => <ExpenseItem key={d.id} d={d} onClick={() => onEditar(d)} />)
        ) : (
          <Vazio>Nenhuma despesa em {nomeMes(mes)} ainda.</Vazio>
        )}
      </div>

      <ComprovantesCard comprovantes={dados.comprovantes} despesas={dados.despesas} mes={mes} />
    </>
  );
}

/* ───────────── Despesas ───────────── */
export function DespesasView({ c, onEditar }: { c: C; onEditar: (d: Despesa) => void }) {
  const [filtro, setFiltro] = useState<"todas" | Tipo>("todas");
  const qf = c.ds.filter((d) => d.tipo === "fixa").length;
  const fl = c.ds.filter((d) => filtro === "todas" || d.tipo === filtro);
  const filtros: { v: "todas" | Tipo; l: string }[] = [
    { v: "todas", l: "Todas" },
    { v: "fixa", l: "Fixas" },
    { v: "extra", l: "Extraordinárias" },
  ];
  return (
    <>
      <div className="text-sm font-semibold text-muted-foreground">
        {c.ds.length} lançamentos · {qf} fixas · {c.ds.length - qf} extras · {brl(c.total)}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar despesas">
        {filtros.map((f) => (
          <Button
            key={f.v}
            variant="secondary"
            aria-pressed={filtro === f.v}
            onClick={() => setFiltro(f.v)}
            className={cn(
              "h-11 rounded-full px-4 text-[13px] font-semibold",
              filtro === f.v && "bg-foreground text-background hover:bg-foreground/90"
            )}
          >
            {f.l}
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-2.5">
        {fl.length ? (
          fl.map((d) => <ExpenseItem key={d.id} d={d} onClick={() => onEditar(d)} />)
        ) : (
          <Vazio>Nada por aqui. Toque no + para lançar.</Vazio>
        )}
      </div>
    </>
  );
}

/* ───────────── Sócios ───────────── */
export function SociosView({
  c,
  mes,
  onEditarPag,
}: {
  c: C;
  mes: string;
  onEditarPag: (p: Pagamento) => void;
}) {
  const psO = [...c.ps].sort((a, b) => b.data.localeCompare(a.data));
  return (
    <>
      <div className="text-sm font-semibold text-muted-foreground">
        Cada um paga 1/3 · cota de {brl(c.cota)}
      </div>
      <div className="flex flex-col gap-2.5">
        {c.socios.map((s) => {
          const z = Math.abs(s.saldo) < 0.01;
          return (
            <Card key={s.n} className="flex-row items-center gap-3.5 rounded-[20px] p-4 shadow-none">
              <Avatar className="size-12">
                <AvatarFallback className="bg-primary font-slab text-xl font-bold text-primary-foreground">
                  {s.n[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="font-bold">{s.n}</div>
                <div className="text-xs text-muted-foreground">Pagou {brl(s.pago)} em despesas</div>
              </div>
              <div className="text-right">
                <div className={cn("font-bold", z ? "text-foreground" : s.saldo > 0 ? "text-ok" : "text-destructive")}>
                  {z ? "" : s.saldo > 0 ? "+ " : "− "}
                  {brl(Math.abs(s.saldo))}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {z ? "em dia" : s.saldo > 0 ? "a receber" : "a pagar"}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="gap-0 rounded-[26px] border-0 bg-foreground p-5 text-background shadow-none">
        <h2 className="mb-1.5 font-slab text-lg font-bold">Acertos do mês</h2>
        {c.acertos.length ? (
          c.acertos.map((a) => <AcertoRow key={`${mes}-${a.de}-${a.para}-${a.v}`} a={a} mes={mes} />)
        ) : (
          <div className="pt-1 text-[13px] text-pale">Tudo certo — ninguém deve nada neste mês.</div>
        )}
      </Card>

      <h2 className={titulo2}>Pagamentos registrados</h2>
      <div className="flex flex-col gap-2.5">
        {psO.length ? (
          psO.map((p) => (
            <button
              key={p.id}
              onClick={() => onEditarPag(p)}
              className="block w-full rounded-[20px] border bg-card px-4 py-3.5 text-left transition-colors hover:bg-accent/40"
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="text-[15px] font-semibold">
                  {p.de} → {p.para}
                </div>
                <div className="font-bold">{brl(p.valor)}</div>
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Pago em {dataBR(p.data)}/{p.data.slice(0, 4)} · toque para editar
              </div>
            </button>
          ))
        ) : (
          <Vazio>Nenhum pagamento entre sócios neste mês.</Vazio>
        )}
      </div>
    </>
  );
}

function AcertoRow({ a, mes }: { a: Acerto; mes: string }) {
  const [valor, setValor] = useState(fmtNum(a.v));
  const [data, setData] = useState(hoje());
  const id = `${a.de}-${a.para}`;

  async function registrar() {
    const v = num(valor);
    if (v <= 0) return toast("Informe o valor que foi pago.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return toast("Escolha a data do acerto.");
    if (!(await db.addPagamento({ de: a.de, para: a.para, valor: v, mes, data }))) return;
    toast(
      v < a.v - 0.009
        ? `${a.de} pagou ${brl(v)} a ${a.para}. Ainda falta ${brl(a.v - v)}.`
        : `${a.de} pagou ${brl(v)} a ${a.para}.`
    );
  }

  const campoEscuro =
    "h-11 rounded-xl border-line-dark bg-[#3A2819] px-2.5 text-[15px] text-background [color-scheme:dark]";
  return (
    <div className="flex flex-col gap-2.5 py-3 text-sm">
      <Separator className="-mt-3 mb-0 bg-line-dark" />
      <div className="flex items-center justify-between">
        <span>
          <b>{a.de}</b> paga a <b>{a.para}</b>
        </span>
        <b className="text-gold">{brl(a.v)}</b>
      </div>
      <div className="grid grid-cols-2 items-end gap-2 min-[381px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto]">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`acV${id}`} className="text-[11px] font-semibold text-pale">
            Valor pago (R$)
          </label>
          <Input id={`acV${id}`} inputMode="decimal" className={campoEscuro} value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`acD${id}`} className="text-[11px] font-semibold text-pale">
            Data do acerto
          </label>
          <Input id={`acD${id}`} type="date" className={campoEscuro} value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <Button
          onClick={registrar}
          className="col-span-2 h-11 rounded-xl bg-gold px-3 text-[13px] font-bold text-foreground hover:bg-gold/90 min-[381px]:col-span-1"
        >
          <Check /> Registrar
        </Button>
      </div>
    </div>
  );
}

/* ───────────── Ajustes ───────────── */
export function AjustesView({ dados }: { dados: Dados }) {
  const [orc, setOrc] = useState(fmtNum(dados.orcamento));
  const [fxDesc, setFxDesc] = useState("");
  const [fxValor, setFxValor] = useState("");
  const [fxPag, setFxPag] = useState<Socio>("Matheus");

  async function salvarOrc(e: React.FormEvent) {
    e.preventDefault();
    const v = num(orc);
    if (v <= 0) return toast("Informe um valor maior que zero.");
    if (!(await db.setOrcamento(v))) return;
    setOrc(fmtNum(v));
    toast("Orçamento salvo.");
  }

  async function addFixa(e: React.FormEvent) {
    e.preventDefault();
    const desc = fxDesc.trim();
    const v = num(fxValor);
    if (!desc || v <= 0) return toast("Preencha descrição e valor da despesa fixa.");
    if (!(await db.addFixa({ desc, valor: v, pag: fxPag }))) return;
    setFxDesc("");
    setFxValor("");
    toast("Despesa fixa cadastrada.");
  }

  return (
    <>
      <Card className="gap-0 rounded-[20px] p-4 shadow-none">
        <h2 className={titulo2}>Orçamento mensal</h2>
        <p className="mt-1 mb-3 text-[13px] text-muted-foreground">Limite usado na barra do início.</p>
        <form onSubmit={salvarOrc} className="flex items-end gap-2.5">
          <Campo id="orc" label="Valor (R$)" className="flex-1">
            <Input id="orc" inputMode="decimal" placeholder="7.000,00" className="campo" value={orc} onChange={(e) => setOrc(e.target.value)} />
          </Campo>
          <Button type="submit" className="h-[50px] rounded-[18px] px-5 font-bold">
            Salvar
          </Button>
        </form>
      </Card>

      <Card className="gap-0 rounded-[20px] p-4 shadow-none">
        <h2 className={titulo2}>Despesas fixas recorrentes</h2>
        <p className="mt-1 mb-3 text-[13px] text-muted-foreground">
          As contas padrão (energia, condomínio, aluguel, faxina, marina, internet e piscineiro) já
          aparecem no início como contas do mês. Cadastre aqui outras despesas de valor fixo (ex.: caseiro) para
          lançar todas de uma vez.
        </p>
        <div className="mb-3 flex flex-col gap-2">
          {dados.fixas.length ? (
            dados.fixas.map((f) => (
              <div key={f.id} className="flex items-center justify-between rounded-2xl bg-background px-3 py-2.5">
                <div>
                  <div className="font-semibold">{f.desc}</div>
                  <div className="text-xs text-muted-foreground">
                    {brl(f.valor)} · paga: {f.pag}
                  </div>
                </div>
                <Button
                  variant="link"
                  className="font-semibold text-destructive"
                  onClick={async () => {
                    if (!(await db.excluirFixa(f.id))) return;
                    toast("Despesa fixa removida.");
                  }}
                >
                  Remover
                </Button>
              </div>
            ))
          ) : (
            <div className="text-[13px] text-muted-foreground">Nenhuma despesa fixa cadastrada.</div>
          )}
        </div>
        <form onSubmit={addFixa} className="flex flex-col gap-2.5">
          <Campo id="fxDesc" label="Descrição">
            <Input id="fxDesc" maxLength={80} placeholder="Ex.: Salário do caseiro" className="campo" value={fxDesc} onChange={(e) => setFxDesc(e.target.value)} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo id="fxValor" label="Valor (R$)">
              <Input id="fxValor" inputMode="decimal" placeholder="0,00" className="campo" value={fxValor} onChange={(e) => setFxValor(e.target.value)} />
            </Campo>
            <Campo id="fxPag" label="Quem paga">
              <SocioSelect id="fxPag" value={fxPag} onChange={setFxPag} />
            </Campo>
          </div>
          <Button type="submit" variant="secondary" className="h-auto rounded-2xl py-3.5 font-semibold">
            Adicionar despesa fixa
          </Button>
        </form>
      </Card>

      <AcessoCard />
    </>
  );
}

function AcessoCard() {
  const [nova, setNova] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (nova.trim().length < 8) return toast("A senha precisa ter pelo menos 8 caracteres.");
    setSalvando(true);
    const ok = await trocarSenha(nova.trim());
    setSalvando(false);
    if (ok) {
      setNova("");
      toast("Senha trocada. Avise os outros sócios.");
    }
  }

  return (
    <Card className="gap-0 rounded-[20px] p-4 shadow-none">
      <h2 className={titulo2}>Senha do rancho</h2>
      <p className="mt-1 mb-3 text-[13px] text-muted-foreground">
        A mesma senha dá acesso aos três sócios. Ao trocar, os outros precisam entrar de novo com a nova.
      </p>
      <form onSubmit={onSubmit} className="flex items-end gap-2.5">
        <Campo id="novaSenha" label="Nova senha" className="flex-1">
          <Input id="novaSenha" type="password" autoComplete="new-password" className="campo" value={nova} onChange={(e) => setNova(e.target.value)} />
        </Campo>
        <Button type="submit" disabled={salvando} className="h-[50px] rounded-[18px] px-5 font-bold">
          Trocar
        </Button>
      </form>
      <Separator className="my-4" />
      <Button variant="outline" className="h-auto rounded-2xl bg-transparent py-3 font-semibold" onClick={() => sair()}>
        Sair deste aparelho
      </Button>
    </Card>
  );
}
