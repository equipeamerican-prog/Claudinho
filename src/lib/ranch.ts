export const SOCIOS = ["Matheus", "Samuel", "Juninho"] as const;
export type Socio = (typeof SOCIOS)[number];

export const PADRAO = [
  "Energia",
  "Condomínio",
  "Aluguel",
  "Faxina",
  "Marina",
  "Internet",
  "Piscineiro",
] as const;
export type ContaPadrao = (typeof PADRAO)[number];

export type Tipo = "fixa" | "extra";

export interface Despesa {
  id: string;
  desc: string;
  valor: number;
  tipo: Tipo;
  pag: Socio;
  /** Quando mais de um sócio pagou: quanto cada um pagou. */
  pagos?: Partial<Record<Socio, number>> | null;
  data: string; // AAAA-MM-DD
  mes: string; // AAAA-MM
  criadoEm: string;
  padrao?: ContaPadrao | null;
  fixaId?: string | null;
}

export interface Pagamento {
  id: string;
  de: Socio;
  para: Socio;
  valor: number;
  data: string;
  mes: string;
  criadoEm: string;
}

export interface Fixa {
  id: string;
  desc: string;
  valor: number;
  pag: Socio;
  criadoEm: string;
}

export const CATEGORIAS = [
  "Imóvel",
  "Veículo",
  "Embarcação",
  "Equipamento",
  "Móveis",
  "Animais",
  "Outros",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

/** Um bem do patrimônio do rancho, dividido igualmente entre os três sócios. */
export interface Bem {
  id: string;
  nome: string;
  categoria: Categoria;
  valor: number;
  data: string | null; // AAAA-MM-DD de aquisição
  obs: string | null;
  criadoEm: string;
}

export interface Acerto {
  de: Socio;
  para: Socio;
  v: number;
}

export const norm = (t: string) =>
  String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export const brl = (v: number) =>
  (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const fmtNum = (v?: number | null) =>
  v ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";

/** Converte "1.234,56", "1234.56" ou "R$ 10" em número com 2 casas. */
export const num = (input: string | number | null | undefined) => {
  let s = String(input ?? "").trim().replace(/[R$\s]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

const pad = (n: number) => String(n).padStart(2, "0");
export const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const mesDe = (iso: string) => iso.slice(0, 7);
export const dataBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export function nomeMes(m: string) {
  const [y, mm] = m.split("-").map(Number);
  const t = new Date(y, mm - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  return t[0].toUpperCase() + t.slice(1);
}

export function somaMes(m: string, delta: number) {
  const [y, mm] = m.split("-").map(Number);
  const n = new Date(y, mm - 1 + delta, 1);
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}`;
}

/** Data padrão para um lançamento no mês exibido. */
export const diaPadrao = (mes: string) => (mes === mesDe(hoje()) ? hoje() : `${mes}-01`);

export const pagoPor = (d: Despesa, n: Socio) =>
  d.pagos ? d.pagos[n] || 0 : d.pag === n ? d.valor : 0;

export const quem = (d: Despesa) =>
  d.pagos
    ? SOCIOS.filter((n) => (d.pagos?.[n] || 0) > 0)
        .map((n) => `${n} (${brl(d.pagos![n]!)})`)
        .join(", ")
    : d.pag;

export const ehPadrao = (d: Despesa, n: ContaPadrao) =>
  d.tipo === "fixa" && (d.padrao === n || norm(d.desc) === norm(n));

export function calc(mes: string, despesas: Despesa[], pagamentos: Pagamento[]) {
  const ds = despesas
    .filter((d) => d.mes === mes)
    .sort((a, b) => (b.data + b.criadoEm).localeCompare(a.data + a.criadoEm));
  const ps = pagamentos.filter((p) => p.mes === mes);
  const total = ds.reduce((s, d) => s + d.valor, 0);
  const fixas = ds.filter((d) => d.tipo === "fixa").reduce((s, d) => s + d.valor, 0);
  const cota = total / SOCIOS.length;

  const socios = SOCIOS.map((n) => {
    const pago = ds.reduce((s, d) => s + pagoPor(d, n), 0);
    const env = ps.filter((p) => p.de === n).reduce((s, p) => s + p.valor, 0);
    const rec = ps.filter((p) => p.para === n).reduce((s, p) => s + p.valor, 0);
    return { n, pago, saldo: pago - cota + env - rec };
  });

  const dev = socios.filter((x) => x.saldo < -0.009).map((x) => ({ n: x.n, v: -x.saldo }));
  const cre = socios.filter((x) => x.saldo > 0.009).map((x) => ({ n: x.n, v: x.saldo }));
  const acertos: Acerto[] = [];
  let i = 0;
  let j = 0;
  while (i < dev.length && j < cre.length) {
    const v = Math.round(Math.min(dev[i].v, cre[j].v) * 100) / 100;
    if (v >= 0.01) acertos.push({ de: dev[i].n, para: cre[j].n, v });
    dev[i].v -= v;
    cre[j].v -= v;
    if (dev[i].v < 0.01) i++;
    if (cre[j].v < 0.01) j++;
  }
  return { ds, ps, total, fixas, cota, socios, acertos };
}

/* ───────────── Comprovantes ───────────── */
export const TIPOS_COMPROVANTE = ["Nota fiscal", "Recibo", "Outro"] as const;
export type TipoComprovante = (typeof TIPOS_COMPROVANTE)[number];

export interface Comprovante {
  id: string;
  descricao: string;
  tipo: TipoComprovante;
  data: string; // AAAA-MM-DD
  mes: string; // AAAA-MM
  despesaId: string | null;
  mime: string;
  tamanho: number;
  criadoEm: string;
}
