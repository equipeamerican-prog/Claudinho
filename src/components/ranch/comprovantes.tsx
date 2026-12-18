"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, FileText, Paperclip, Receipt } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { baixarComprovante, db } from "@/lib/store";
import {
  TIPOS_COMPROVANTE,
  brl,
  dataBR,
  hoje,
  nomeMes,
  type Comprovante,
  type Despesa,
  type TipoComprovante,
} from "@/lib/ranch";
import { Campo } from "./expense-sheet";
import { Vazio } from "./expense-item";

const LIMITE = 3 * 1024 * 1024; // 3 MB, o mesmo limite do banco
const SEM_DESPESA = "nenhuma";

type Tela = { modo: "lista" } | { modo: "novo" } | { modo: "ver"; k: Comprovante };

/** Cartão da tela Início que abre os comprovantes do mês. */
export function ComprovantesCard({
  comprovantes,
  despesas,
  mes,
}: {
  comprovantes: Comprovante[];
  despesas: Despesa[];
  mes: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [tela, setTela] = useState<Tela>({ modo: "lista" });
  const doMes = comprovantes.filter((k) => k.mes === mes);

  function abrir(o: boolean) {
    setAberto(o);
    if (o) setTela({ modo: "lista" });
  }

  return (
    <>
      <button
        onClick={() => abrir(true)}
        className="flex w-full items-center gap-3 rounded-[20px] border bg-card px-4 py-3.5 text-left transition-colors hover:bg-accent/40"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-foreground text-gold">
          <Receipt className="size-5" />
        </span>
        <span className="flex-1">
          <span className="block text-base font-bold">Comprovantes</span>
          <span className="block text-xs text-muted-foreground">
            {doMes.length
              ? `${doMes.length} ${doMes.length > 1 ? "notas e recibos" : "comprovante"} em ${nomeMes(mes)}`
              : `Notas e recibos de ${nomeMes(mes)}`}
          </span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" />
      </button>

      <Sheet open={aberto} onOpenChange={abrir}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[94vh] max-w-[480px] overflow-y-auto rounded-t-[28px] border-0 bg-background"
        >
          {aberto && tela.modo === "lista" && (
            <Lista
              itens={doMes}
              despesas={despesas}
              mes={mes}
              onNovo={() => setTela({ modo: "novo" })}
              onVer={(k) => setTela({ modo: "ver", k })}
            />
          )}
          {aberto && tela.modo === "novo" && (
            <NovoComprovante despesas={despesas.filter((d) => d.mes === mes)} mes={mes} onVoltar={() => setTela({ modo: "lista" })} />
          )}
          {aberto && tela.modo === "ver" && (
            <Visualizar
              k={tela.k}
              despesa={despesas.find((d) => d.id === tela.k.despesaId)}
              onVoltar={() => setTela({ modo: "lista" })}
            />
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Lista({
  itens,
  despesas,
  mes,
  onNovo,
  onVer,
}: {
  itens: Comprovante[];
  despesas: Despesa[];
  mes: string;
  onNovo: () => void;
  onVer: (k: Comprovante) => void;
}) {
  return (
    <div className="flex flex-col gap-4 px-5 pt-5 pb-7">
      <SheetHeader className="p-0">
        <SheetTitle className="font-slab text-[26px] font-bold">Comprovantes</SheetTitle>
        <SheetDescription className="text-[13px]">Notas fiscais e recibos de {nomeMes(mes)}.</SheetDescription>
      </SheetHeader>
      <Button onClick={onNovo} className="h-auto rounded-[18px] py-4 text-base font-bold">
        <Paperclip className="size-5" /> Adicionar comprovante
      </Button>
      <div className="flex flex-col gap-2.5">
        {itens.length ? (
          itens.map((k) => {
            const d = despesas.find((x) => x.id === k.despesaId);
            return (
              <button
                key={k.id}
                onClick={() => onVer(k)}
                className="flex w-full items-center gap-3 rounded-[20px] border bg-card px-4 py-3.5 text-left transition-colors hover:bg-accent/40"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  {k.mime === "application/pdf" ? <FileText className="size-5" /> : <Receipt className="size-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold tracking-wide text-primary uppercase">{k.tipo}</span>
                  <span className="block truncate font-semibold">{k.descricao}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {dataBR(k.data)}
                    {d ? ` · ${d.desc} (${brl(d.valor)})` : ""}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" />
              </button>
            );
          })
        ) : (
          <Vazio>Nenhum comprovante em {nomeMes(mes)} ainda.</Vazio>
        )}
      </div>
    </div>
  );
}

/** Reduz fotos para no máximo 1800 px e JPEG, para caberem no limite. */
async function prepararImagem(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f);
  const escala = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("imagem"))), "image/jpeg", 0.82)
  );
}

function paraBase64(b: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] ?? "");
    r.onerror = () => falha(r.error);
    r.readAsDataURL(b);
  });
}

function NovoComprovante({ despesas, mes, onVoltar }: { despesas: Despesa[]; mes: string; onVoltar: () => void }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<TipoComprovante>("Nota fiscal");
  const hj = hoje();
  const [data, setData] = useState(hj.startsWith(mes) ? hj : `${mes}-01`);
  const [despesaId, setDespesaId] = useState(SEM_DESPESA);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function escolherDespesa(id: string) {
    setDespesaId(id);
    const d = despesas.find((x) => x.id === id);
    if (d && !descricao.trim()) setDescricao(d.desc);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!arquivo) return setErro("Escolha a foto ou o PDF do comprovante.");
    const desc = descricao.trim();
    if (!desc) return setErro("Escreva do que é o comprovante.");
    if (!data.startsWith(mes)) return setErro(`A data precisa ser de ${nomeMes(mes)}.`);
    setErro("");
    setSalvando(true);
    try {
      const pdf = arquivo.type === "application/pdf";
      const blob = pdf ? arquivo : await prepararImagem(arquivo);
      if (blob.size > LIMITE) {
        setSalvando(false);
        return setErro("O arquivo passa de 3 MB. Tire uma foto do documento ou envie um PDF menor.");
      }
      const ok = await db.addComprovante({
        descricao: desc,
        tipo,
        data,
        mes,
        despesaId: despesaId === SEM_DESPESA ? null : despesaId,
        mime: pdf ? "application/pdf" : "image/jpeg",
        arquivo: await paraBase64(blob),
      });
      setSalvando(false);
      if (!ok) return;
      toast("Comprovante salvo.");
      onVoltar();
    } catch {
      setSalvando(false);
      setErro("Não foi possível ler esse arquivo. Tente uma foto (JPG ou PNG) ou um PDF.");
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4 px-5 pt-5 pb-7">
      <SheetHeader className="p-0">
        <SheetTitle className="font-slab text-[26px] font-bold">Novo comprovante</SheetTitle>
        <SheetDescription className="text-[13px]">Foto ou PDF da nota fiscal ou do recibo.</SheetDescription>
      </SheetHeader>

      <input
        ref={input}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={(e) => {
          setArquivo(e.target.files?.[0] ?? null);
          setErro("");
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className={cn(
          "flex flex-col items-center gap-1.5 rounded-[20px] border border-dashed px-4 py-6 text-center transition-colors hover:bg-accent/40",
          arquivo ? "border-primary bg-card" : "border-pale"
        )}
      >
        <Paperclip className="size-6 text-primary" />
        <span className="font-semibold">{arquivo ? arquivo.name : "Tirar foto ou escolher arquivo"}</span>
        <span className="text-xs text-muted-foreground">
          {arquivo ? "Toque para trocar" : "Foto (JPG, PNG, HEIC) ou PDF de até 3 MB"}
        </span>
      </button>

      <Campo id="kDesc" label="Descrição">
        <Input id="kDesc" maxLength={80} placeholder="Ex.: Conta de energia de dezembro" className="campo" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo id="kTipo" label="Tipo">
          <Select value={tipo} onValueChange={(v) => setTipo(v as TipoComprovante)}>
            <SelectTrigger id="kTipo" className="campo w-full data-[size=default]:h-[50px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-card">
              {TIPOS_COMPROVANTE.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
        <Campo id="kData" label="Data">
          <Input id="kData" type="date" className="campo" value={data} onChange={(e) => setData(e.target.value)} />
        </Campo>
      </div>
      <Campo id="kDesp" label="Despesa (opcional)">
        <Select value={despesaId} onValueChange={escolherDespesa}>
          <SelectTrigger id="kDesp" className="campo w-full data-[size=default]:h-[50px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-card">
            <SelectItem value={SEM_DESPESA}>Nenhuma</SelectItem>
            {despesas.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.desc} · {brl(d.valor)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Campo>

      {erro && <p className="text-[13px] font-semibold text-destructive">{erro}</p>}
      <Button type="submit" disabled={salvando} className="h-auto rounded-[18px] py-4 text-base font-bold">
        {salvando ? "Enviando…" : "Salvar comprovante"}
      </Button>
      <Button type="button" variant="ghost" onClick={onVoltar} className="font-semibold">
        Voltar
      </Button>
    </form>
  );
}

function Visualizar({ k, despesa, onVoltar }: { k: Comprovante; despesa?: Despesa; onVoltar: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const pdf = k.mime === "application/pdf";

  useEffect(() => {
    let vivo = true;
    let criada: string | null = null;
    baixarComprovante(k.id).then((b) => {
      if (!vivo) return;
      if (!b) return setFalhou(true);
      criada = URL.createObjectURL(b);
      setUrl(criada);
    });
    return () => {
      vivo = false;
      if (criada) URL.revokeObjectURL(criada);
    };
  }, [k.id]);

  async function excluir() {
    if (!confirmDel) return setConfirmDel(true);
    if (!(await db.excluirComprovante(k.id))) return;
    toast("Comprovante excluído.");
    onVoltar();
  }

  const nomeArquivo = `${k.descricao.replace(/[^\p{L}\p{N} -]/gu, "").trim() || "comprovante"}.${pdf ? "pdf" : "jpg"}`;

  return (
    <div className="flex flex-col gap-4 px-5 pt-5 pb-7">
      <SheetHeader className="p-0">
        <span className="text-[11px] font-bold tracking-wide text-primary uppercase">{k.tipo}</span>
        <SheetTitle className="font-slab text-[24px] font-bold">{k.descricao}</SheetTitle>
        <SheetDescription className="text-[13px]">
          {dataBR(k.data)}
          {despesa ? ` · ${despesa.desc} (${brl(despesa.valor)})` : ""}
        </SheetDescription>
      </SheetHeader>

      <div className="grid min-h-48 place-items-center overflow-hidden rounded-[20px] border bg-card">
        {falhou ? (
          <span className="p-6 text-sm text-muted-foreground">Não foi possível carregar o arquivo.</span>
        ) : !url ? (
          <span className="p-6 text-sm text-muted-foreground">Carregando…</span>
        ) : pdf ? (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <FileText className="size-10 text-primary" />
            <span className="text-sm text-muted-foreground">Documento PDF</span>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={k.descricao} className="h-auto w-full" />
        )}
      </div>

      {url && (
        <Button asChild className="h-auto rounded-[18px] py-4 text-base font-bold">
          <a href={url} download={nomeArquivo} target="_blank" rel="noopener">
            {pdf ? "Abrir PDF" : "Baixar imagem"}
          </a>
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        onClick={excluir}
        className="h-auto rounded-2xl border-[#E2B4A8] bg-transparent py-3 font-semibold text-destructive hover:bg-destructive/5 hover:text-destructive"
      >
        {confirmDel ? "Toque de novo para confirmar" : "Excluir comprovante"}
      </Button>
      <Button type="button" variant="ghost" onClick={onVoltar} className="font-semibold">
        Voltar
      </Button>
    </div>
  );
}
