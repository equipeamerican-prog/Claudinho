-- Esquema do Ecomm-Ranch. Já aplicado no projeto Supabase "ecomm-ranch".
-- Depois de aplicar em um projeto novo, defina a senha inicial:
--   insert into private.acesso (id, senha_hash)
--   values (1, extensions.crypt('SUA-SENHA', extensions.gen_salt('bf')));

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.acesso (
  id int primary key default 1 check (id = 1),
  senha_hash text not null
);

create table public.fixas (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (char_length(descricao) between 1 and 80),
  valor numeric(12,2) not null check (valor > 0),
  pag text not null check (pag in ('Matheus','Samuel','Juninho')),
  criado_em timestamptz not null default now()
);

create table public.despesas (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (char_length(descricao) between 1 and 80),
  valor numeric(12,2) not null check (valor > 0),
  tipo text not null check (tipo in ('fixa','extra')),
  pag text not null check (pag in ('Matheus','Samuel','Juninho')),
  pagos jsonb,
  data date not null,
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  padrao text,
  fixa_id uuid references public.fixas(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index on public.despesas (mes);
create index on public.despesas (fixa_id);

create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  de text not null check (de in ('Matheus','Samuel','Juninho')),
  para text not null check (para in ('Matheus','Samuel','Juninho') and para <> de),
  valor numeric(12,2) not null check (valor > 0),
  data date not null,
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  criado_em timestamptz not null default now()
);
create index on public.pagamentos (mes);

create table public.config (
  id int primary key default 1 check (id = 1),
  orcamento numeric(12,2) not null default 7000 check (orcamento > 0)
);
insert into public.config default values;

-- Acesso só pelas funções abaixo: RLS ligado e nenhuma policy.
alter table public.fixas enable row level security;
alter table public.despesas enable row level security;
alter table public.pagamentos enable row level security;
alter table public.config enable row level security;
revoke all on public.fixas, public.despesas, public.pagamentos, public.config from anon, authenticated;

create or replace function private.confere(p_senha text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_senha is null or not exists (
    select 1 from private.acesso a where a.senha_hash = extensions.crypt(p_senha, a.senha_hash)
  ) then
    perform pg_sleep(0.5);
    raise exception 'senha_invalida' using errcode = '28P01';
  end if;
end $$;

create or replace function public.ranch_verificar(p_senha text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.confere(p_senha);
  return true;
end $$;

create or replace function public.ranch_dados(p_senha text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform private.confere(p_senha);
  return jsonb_build_object(
    'despesas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', d.id, 'desc', d.descricao, 'valor', d.valor, 'tipo', d.tipo, 'pag', d.pag,
        'pagos', d.pagos, 'data', d.data::text, 'mes', d.mes, 'padrao', d.padrao,
        'fixaId', d.fixa_id, 'criadoEm', d.criado_em)) from public.despesas d), '[]'::jsonb),
    'pagamentos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'de', p.de, 'para', p.para, 'valor', p.valor, 'data', p.data::text,
        'mes', p.mes, 'criadoEm', p.criado_em)) from public.pagamentos p), '[]'::jsonb),
    'fixas', coalesce((select jsonb_agg(jsonb_build_object(
        'id', f.id, 'desc', f.descricao, 'valor', f.valor, 'pag', f.pag, 'criadoEm', f.criado_em)
        order by f.criado_em) from public.fixas f), '[]'::jsonb),
    'orcamento', (select c.orcamento from public.config c where c.id = 1)
  );
end $$;

create or replace function public.ranch_mutar(p_senha text, p_op text, p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.confere(p_senha);
  case p_op
  when 'salvar_despesa' then
    if p->>'id' is null then
      insert into public.despesas (descricao, valor, tipo, pag, pagos, data, mes, padrao, fixa_id)
      values (p->>'desc', (p->>'valor')::numeric, p->>'tipo', p->>'pag', nullif(p->'pagos', 'null'::jsonb),
              (p->>'data')::date, p->>'mes', p->>'padrao', (p->>'fixaId')::uuid);
    else
      update public.despesas set descricao = p->>'desc', valor = (p->>'valor')::numeric, tipo = p->>'tipo',
        pag = p->>'pag', pagos = nullif(p->'pagos', 'null'::jsonb), data = (p->>'data')::date,
        mes = p->>'mes', padrao = p->>'padrao', fixa_id = (p->>'fixaId')::uuid
      where id = (p->>'id')::uuid;
    end if;
  when 'excluir_despesa' then
    delete from public.despesas where id = (p->>'id')::uuid;
  when 'add_pagamento' then
    insert into public.pagamentos (de, para, valor, data, mes)
    values (p->>'de', p->>'para', (p->>'valor')::numeric, (p->>'data')::date, p->>'mes');
  when 'editar_pagamento' then
    update public.pagamentos set de = p->>'de', para = p->>'para', valor = (p->>'valor')::numeric,
      data = (p->>'data')::date where id = (p->>'id')::uuid;
  when 'excluir_pagamento' then
    delete from public.pagamentos where id = (p->>'id')::uuid;
  when 'add_fixa' then
    insert into public.fixas (descricao, valor, pag) values (p->>'desc', (p->>'valor')::numeric, p->>'pag');
  when 'excluir_fixa' then
    delete from public.fixas where id = (p->>'id')::uuid;
  when 'set_orcamento' then
    update public.config set orcamento = (p->>'valor')::numeric where id = 1;
  else
    raise exception 'operacao_invalida';
  end case;
end $$;

create or replace function public.ranch_trocar_senha(p_senha text, p_nova text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.confere(p_senha);
  if char_length(coalesce(p_nova, '')) < 6 then
    raise exception 'senha_curta';
  end if;
  update private.acesso set senha_hash = extensions.crypt(p_nova, extensions.gen_salt('bf')) where id = 1;
end $$;

revoke all on function private.confere(text) from public, anon, authenticated;
revoke all on function public.ranch_verificar(text), public.ranch_dados(text),
  public.ranch_mutar(text, text, jsonb), public.ranch_trocar_senha(text, text) from public;
grant execute on function public.ranch_verificar(text), public.ranch_dados(text),
  public.ranch_mutar(text, text, jsonb), public.ranch_trocar_senha(text, text) to anon, authenticated;
