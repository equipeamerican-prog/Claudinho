"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { entrar } from "@/lib/store";
import { Campo } from "./expense-sheet";

export function LoginScreen() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!senha.trim()) return setErro("Digite a senha do rancho.");
    setEnviando(true);
    const msg = await entrar(senha.trim());
    setEnviando(false);
    if (msg) setErro(msg);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col items-center justify-center gap-6 bg-background px-6">
      <Image
        src="/logo.jpg"
        alt="Logo Ecomm-Ranch"
        width={140}
        height={140}
        priority
        className="size-[140px] rounded-full border-4 border-primary object-cover"
      />
      <h1 className="text-center font-slab text-[34px] leading-tight font-extrabold tracking-[-1px]">
        Controle de gastos do rancho
      </h1>
      <Card className="w-full gap-0 rounded-[22px] p-5 shadow-none">
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <Campo id="senha" label="Senha do rancho">
            <Input
              id="senha"
              type="password"
              autoComplete="current-password"
              className="campo"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              aria-invalid={!!erro}
            />
          </Campo>
          {erro && <p className="text-[13px] font-semibold text-destructive">{erro}</p>}
          <Button type="submit" disabled={enviando} className="h-auto rounded-[18px] py-4 text-base font-bold">
            {enviando ? "Entrando…" : "Entrar"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            A mesma senha vale para Matheus, Samuel e Juninho.
          </p>
        </form>
      </Card>
    </div>
  );
}

export function Carregando() {
  return (
    <div className="mx-auto grid min-h-screen max-w-[480px] place-items-center bg-background text-sm text-muted-foreground">
      Carregando os dados do rancho…
    </div>
  );
}
