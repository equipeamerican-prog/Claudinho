"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import type { Bem, Comprovante, Despesa, Fixa, Pagamento } from "./ranch";

/**
 * Dados compartilhados no Supabase.
 * As tabelas ficam fechadas ao público (RLS sem policies); tudo passa por
 * funções RPC que conferem a "senha do rancho" (ver supabase/migrations).
 */
export interface Dados {
  despesas: Despesa[];
  pagamentos: Pagamento[];
  fixas: Fixa[];
  patrimonio: Bem[];
  comprovantes: Comprovante[];
  orcamento: number;
}

export type Status = "iniciando" | "sem-senha" | "carregando" | "ok" | "offline";

interface Estado {
  status: Status;
  dados: Dados;
}

const SENHA_KEY = "ecomm-ranch:senha";
const VAZIO: Dados = { despesas: [], pagamentos: [], fixas: [], patrimonio: [], comprovantes: [], orcamento: 7000 };
const INICIAL: Estado = { status: "iniciando", dados: VAZIO };

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  { auth: { persistSession: false } }
);

let estado: Estado = INICIAL;
let senha: string | null = null;
let iniciado = false;
const ouvintes = new Set<() => void>();

function set(parcial: Partial<Estado>) {
  estado = { ...estado, ...parcial };
  ouvintes.forEach((l) => l());
}

/** Respostas das funções do banco quando a senha não confere. */
type Falha = "senha_invalida" | "bloqueado";
const ehFalha = (v: unknown): v is Falha => v === "senha_invalida" || v === "bloqueado";
const MSG_BLOQUEADO = "Muitas tentativas de senha. Aguarde 15 minutos e tente de novo.";

function tratarFalha(f: Falha) {
  if (f === "bloqueado") {
    toast(MSG_BLOQUEADO);
    set({ status: "offline" });
  } else {
    sair("A senha do rancho mudou. Entre de novo.");
  }
}

function normaliza(raw: Dados): Dados {
  const n = (v: unknown) => Number(v) || 0;
  return {
    despesas: (raw.despesas ?? []).map((d) => ({
      ...d,
      valor: n(d.valor),
      pagos: d.pagos ?? null,
      padrao: d.padrao ?? null,
      fixaId: d.fixaId ?? null,
    })),
    pagamentos: (raw.pagamentos ?? []).map((p) => ({ ...p, valor: n(p.valor) })),
    fixas: (raw.fixas ?? []).map((f) => ({ ...f, valor: n(f.valor) })),
    patrimonio: (raw.patrimonio ?? []).map((b) => ({ ...b, valor: n(b.valor), data: b.data ?? null, obs: b.obs ?? null })),
    comprovantes: (raw.comprovantes ?? []).map((k) => ({ ...k, despesaId: k.despesaId ?? null, tamanho: n(k.tamanho) })),
    orcamento: n(raw.orcamento) || 7000,
  };
}

export async function recarregar() {
  if (!senha) return;
  const { data, error } = await supabase.rpc("ranch_dados", { p_senha: senha });
  if (error) {
    set({ status: "offline" });
    return;
  }
  const erro = (data as { erro?: unknown } | null)?.erro;
  if (ehFalha(erro)) return tratarFalha(erro);
  set({ status: "ok", dados: normaliza(data as Dados) });
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  senha = localStorage.getItem(SENHA_KEY);
  if (!senha) {
    set({ status: "sem-senha" });
  } else {
    set({ status: "carregando" });
    recarregar();
  }
  // Mantém os três sócios em dia: atualiza ao voltar para a aba e a cada 20 s.
  const tick = () => document.visibilityState === "visible" && recarregar();
  document.addEventListener("visibilitychange", tick);
  window.addEventListener("focus", tick);
  setInterval(tick, 20000);
}

function subscribe(l: () => void) {
  ouvintes.add(l);
  iniciar();
  return () => ouvintes.delete(l);
}

export function useEstado() {
  return useSyncExternalStore(subscribe, () => estado, () => INICIAL);
}

export function useDados() {
  return useEstado().dados;
}

export async function entrar(s: string): Promise<string | null> {
  const { data, error } = await supabase.rpc("ranch_verificar", { p_senha: s });
  if (error) return "Sem conexão com o banco. Tente de novo.";
  if (data === "bloqueado") return MSG_BLOQUEADO;
  if (data !== "ok") return "Senha incorreta.";
  senha = s;
  localStorage.setItem(SENHA_KEY, s);
  set({ status: "carregando" });
  await recarregar();
  return null;
}

export function sair(msg?: string) {
  senha = null;
  localStorage.removeItem(SENHA_KEY);
  set({ status: "sem-senha", dados: VAZIO });
  if (msg) toast(msg);
}

export async function trocarSenha(nova: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("ranch_trocar_senha", { p_senha: senha, p_nova: nova });
  if (error) {
    toast("Não foi possível trocar a senha.");
    return false;
  }
  if (ehFalha(data)) {
    tratarFalha(data);
    return false;
  }
  if (data !== "ok") {
    toast("A senha precisa ter pelo menos 8 caracteres.");
    return false;
  }
  senha = nova;
  localStorage.setItem(SENHA_KEY, nova);
  return true;
}

async function mutar(op: string, p: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await supabase.rpc("ranch_mutar", { p_senha: senha, p_op: op, p });
  if (error || data !== "ok") {
    if (ehFalha(data)) tratarFalha(data);
    else toast("Não foi possível salvar. Verifique a conexão e tente de novo.");
    return false;
  }
  await recarregar();
  return true;
}

export const db = {
  salvarDespesa: (d: Omit<Despesa, "id" | "criadoEm"> & { id?: string | null }) =>
    mutar("salvar_despesa", { ...d, id: d.id ?? null }),
  excluirDespesa: (id: string) => mutar("excluir_despesa", { id }),
  addPagamento: (p: Omit<Pagamento, "id" | "criadoEm">) => mutar("add_pagamento", { ...p }),
  editarPagamento: (id: string, p: Pick<Pagamento, "de" | "para" | "valor" | "data">) =>
    mutar("editar_pagamento", { id, ...p }),
  excluirPagamento: (id: string) => mutar("excluir_pagamento", { id }),
  addFixa: (f: Omit<Fixa, "id" | "criadoEm">) => mutar("add_fixa", { ...f }),
  excluirFixa: (id: string) => mutar("excluir_fixa", { id }),
  setOrcamento: (v: number) => mutar("set_orcamento", { valor: v }),
  salvarBem: (b: Omit<Bem, "id" | "criadoEm"> & { id?: string | null }) =>
    mutar("salvar_bem", { ...b, id: b.id ?? null }),
  excluirBem: (id: string) => mutar("excluir_bem", { id }),
  addComprovante: (k: Omit<Comprovante, "id" | "criadoEm" | "tamanho"> & { arquivo: string }) =>
    mutar("add_comprovante", { ...k }),
  excluirComprovante: (id: string) => mutar("excluir_comprovante", { id }),
};

/** Baixa o arquivo de um comprovante e devolve um Blob, ou null se falhar. */
export async function baixarComprovante(id: string): Promise<Blob | null> {
  const { data, error } = await supabase.rpc("ranch_comprovante", { p_senha: senha, p_id: id });
  const erro = (data as { erro?: unknown } | null)?.erro;
  if (ehFalha(erro)) {
    tratarFalha(erro);
    return null;
  }
  if (error || erro || !data) {
    toast("Não foi possível abrir o comprovante.");
    return null;
  }
  const { mime, base64 } = data as { mime: string; base64: string };
  const bin = atob(base64.replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
