# Ecomm-Ranch – Controle de gastos

Controle de gastos do rancho dividido entre três sócios (Matheus, Samuel e Juninho).
Feito com **Next.js (App Router)**, **Tailwind CSS v4** e componentes **shadcn/ui** (Radix).

## Rodar

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
```

## Estrutura

- `src/lib/ranch.ts` – tipos, formatação (R$, datas) e o cálculo de cotas e acertos.
- `src/lib/store.ts` – armazenamento dos dados (hoje em `localStorage`).
- `src/components/ranch/` – telas (Início, Despesas, Sócios, Ajustes) e formulários.
- `src/components/ui/` – componentes shadcn/ui.

## Dados (Supabase)

Os dados ficam no Supabase e são os mesmos para os três sócios. As tabelas não são
acessíveis diretamente: o app chama funções (`ranch_dados`, `ranch_mutar`, ...) que
conferem a **senha do rancho** antes de ler ou gravar. A senha pode ser trocada em
Ajustes. O esquema está em `supabase/migrations/`.

Variáveis de ambiente (veja `.env.example`):

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```
