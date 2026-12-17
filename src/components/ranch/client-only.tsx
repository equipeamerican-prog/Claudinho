"use client";

import dynamic from "next/dynamic";

// O app lê a data de hoje e o localStorage, então roda só no navegador.
export const RanchAppClient = dynamic(() => import("./ranch-app").then((m) => m.RanchApp), {
  ssr: false,
  loading: () => (
    <div className="mx-auto grid min-h-screen max-w-[480px] place-items-center bg-background text-sm text-muted-foreground">
      Carregando os dados do rancho…
    </div>
  ),
});
