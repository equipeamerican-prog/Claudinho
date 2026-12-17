"use client";

import { useSyncExternalStore } from "react";
import { createClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import type { Despesa, Fixa, Pagamento } from "./ranch";

/**
 * Dados compartilhados no Supabase.
 * As tabelas ficam fechadas ao público (RLS sem policies); tudo passa por
 * funções RPC que conferem a "senha do rancho" (ver supabase/migrations).
 */
export interface Dados {
  despesas: Despesa[];
  pagamentos: Pagamento[];
  fixas: Fixa[];
  orcamento: number;
}

export type Status = "iniciando" | "sem-senha" | "carregando" | "ok" | "offline";

interface Estado {
  status: Status;
  dados: Dados;
}

const SENHA_KEY = "ecomm-ranch:senha";
const VAZIO: Dados = { despesas: [], pagamentos: [], fixas: [], orcamento: 7000 };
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

const ehSenhaInvalida = (e: { message?: string; code?: string } | null) =>
  !!e && (e.code === "28P01" || /senha_invalida/.test(e.message ?? ""));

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
    orcamento: n(raw.orcamento) || 7000,
  };
}

export async function recarregar() {
  if (!senha) return;
  const { data, error } = await supabase.rpc("ranch_dados", { p_senha: senha });
  if (error) {
    if (ehSenhaInvalida(error)) return sair("A senha do rancho mudou. Entre de novo.");
    set({ status: "offline" });
    return;
  }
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
  const { error } = await supabase.rpc("ranch_verificar", { p_senha: s });
  if (error) return ehSenhaInvalida(error) ? "Senha incorreta." : "Sem conexão com o banco. Tente de novo.";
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
  const { error } = await supabase.rpc("ranch_trocar_senha", { p_senha: senha, p_nova: nova });
  if (error) {
    toast(/senha_curta/.test(error.message) ? "A senha precisa ter pelo menos 6 caracteres." : "Não foi possível trocar a senha.");
    return false;
  }
  senha = nova;
  localStorage.setItem(SENHA_KEY, nova);
  return true;
}

async function mutar(op: string, p: Record<string, unknown>): Promise<boolean> {
  const { error } = await supabase.rpc("ranch_mutar", { p_senha: senha, p_op: op, p });
  if (error) {
    if (ehSenhaInvalida(error)) sair("A senha do rancho mudou. Entre de novo.");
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
};
