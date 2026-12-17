"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { db } from "@/lib/store";
import { SOCIOS, fmtNum, nomeMes, num, type Pagamento, type Socio } from "@/lib/ranch";
import { Campo } from "./expense-sheet";

export function PaymentSheet({
  pagamento,
  onClose,
}: {
  pagamento: Pagamento | null;
  onClose: () => void;
}) {
  return (
    <Sheet open={!!pagamento} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[94vh] max-w-[480px] overflow-y-auto rounded-t-[28px] border-0 bg-background"
      >
        {pagamento && <PaymentForm key={pagamento.id} p={pagamento} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}

function SocioSelect({ id, value, onChange }: { id: string; value: Socio; onChange: (s: Socio) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Socio)}>
      <SelectTrigger id={id} className="campo w-full data-[size=default]:h-[50px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="bg-card">
        {SOCIOS.map((n) => (
          <SelectItem key={n} value={n}>
            {n}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function PaymentForm({ p, onClose }: { p: Pagamento; onClose: () => void }) {
  const [de, setDe] = useState<Socio>(p.de);
  const [para, setPara] = useState<Socio>(p.para);
  const [valor, setValor] = useState(fmtNum(p.valor));
  const [data, setData] = useState(p.data);
  const [erro, setErro] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = num(valor);
    if (de === para) return setErro("Quem pagou e quem recebeu precisam ser sócios diferentes.");
    if (v <= 0) return setErro("Informe um valor maior que zero.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return setErro("Escolha a data do pagamento.");
    if (!(await db.editarPagamento(p.id, { de, para, valor: v, data }))) return;
    toast("Pagamento atualizado.");
    onClose();
  }

  async function excluir() {
    if (!confirmDel) return setConfirmDel(true);
    if (!(await db.excluirPagamento(p.id))) return;
    toast("Pagamento excluído.");
    onClose();
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4 px-5 pt-5 pb-7">
      <SheetHeader className="p-0">
        <SheetTitle className="font-slab text-[26px] font-bold">Editar pagamento</SheetTitle>
        <SheetDescription className="text-[13px]">
          Referente a {nomeMes(p.mes).toLowerCase()}
        </SheetDescription>
      </SheetHeader>
      <div className="grid grid-cols-2 gap-3">
        <Campo id="pDe" label="Quem pagou">
          <SocioSelect id="pDe" value={de} onChange={setDe} />
        </Campo>
        <Campo id="pPara" label="Quem recebeu">
          <SocioSelect id="pPara" value={para} onChange={setPara} />
        </Campo>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Campo id="pValor" label="Valor (R$)">
          <Input id="pValor" inputMode="decimal" className="campo" value={valor} onChange={(e) => setValor(e.target.value)} />
        </Campo>
        <Campo id="pData" label="Data do acerto">
          <Input id="pData" type="date" className="campo" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>
      {erro && <p className="text-[13px] font-semibold text-destructive">{erro}</p>}
      <Button type="submit" className="h-auto rounded-[18px] py-4 text-base font-bold">
        Salvar alterações
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={excluir}
        className="h-auto rounded-2xl border-[#E2B4A8] bg-transparent py-3 font-semibold text-destructive hover:bg-destructive/5 hover:text-destructive"
      >
        {confirmDel ? "Toque de novo para confirmar" : "Excluir pagamento"}
      </Button>
    </form>
  );
}

export { SocioSelect };
