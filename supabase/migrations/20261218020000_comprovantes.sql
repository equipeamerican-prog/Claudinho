-- Comprovantes (notas fiscais e recibos). O arquivo fica no próprio banco,
-- atrás da senha do rancho, como o resto dos dados. Até 3 MB por arquivo.
create table public.comprovantes (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (char_length(descricao) between 1 and 80),
  tipo text not null check (tipo in ('Nota fiscal','Recibo','Outro')),
  data date not null,
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  despesa_id uuid references public.despesas(id) on delete set null,
  mime text not null check (mime in ('image/jpeg','image/png','image/webp','application/pdf')),
  tamanho integer not null check (tamanho between 1 and 3145728),
  conteudo bytea not null,
  criado_em timestamptz not null default now()
);
create index comprovantes_mes_idx on public.comprovantes (mes);
alter table public.comprovantes enable row level security;
revoke all on public.comprovantes from anon, authenticated;

-- Devolve o arquivo de um comprovante (em base64).
create or replace function public.ranch_comprovante(p_senha text, p_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_st text := private.confere(p_senha); v jsonb;
begin
  if v_st <> 'ok' then
    return jsonb_build_object('erro', v_st);
  end if;
  select jsonb_build_object('mime', c.mime, 'base64', encode(c.conteudo, 'base64'))
    into v from public.comprovantes c where c.id = p_id;
  return coalesce(v, jsonb_build_object('erro', 'nao_encontrado'));
end $function$;
revoke all on function public.ranch_comprovante(text, uuid) from public;
grant execute on function public.ranch_comprovante(text, uuid) to anon, authenticated;

-- Salva um comprovante novo, com limite de 3 MB por arquivo e 300 MB no total.
create or replace function private.add_comprovante(p jsonb)
 returns void
 language plpgsql
 set search_path to ''
as $function$
declare v_bin bytea := decode(p->>'arquivo', 'base64');
begin
  if octet_length(v_bin) > 3145728 then
    raise exception 'arquivo_grande';
  end if;
  if (select coalesce(sum(tamanho), 0) from public.comprovantes) + octet_length(v_bin) > 314572800 then
    raise exception 'espaco_cheio';
  end if;
  insert into public.comprovantes (descricao, tipo, data, mes, despesa_id, mime, tamanho, conteudo)
  values (p->>'descricao', p->>'tipo', (p->>'data')::date, p->>'mes',
          nullif(p->>'despesaId', '')::uuid, p->>'mime', octet_length(v_bin), v_bin);
end $function$;
revoke all on function private.add_comprovante(jsonb) from public, anon, authenticated;

-- ranch_dados passa a listar os comprovantes (sem o arquivo) e ranch_mutar
-- ganha 'add_comprovante' e 'excluir_comprovante'.
CREATE OR REPLACE FUNCTION public.ranch_dados(p_senha text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_st text := private.confere(p_senha);
begin
  if v_st <> 'ok' then
    return jsonb_build_object('erro', v_st);
  end if;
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
    'patrimonio', coalesce((select jsonb_agg(jsonb_build_object(
        'id', b.id, 'nome', b.nome, 'categoria', b.categoria, 'valor', b.valor,
        'data', b.data::text, 'obs', b.obs, 'criadoEm', b.criado_em)
        order by b.criado_em) from public.patrimonio b), '[]'::jsonb),
    'comprovantes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', k.id, 'descricao', k.descricao, 'tipo', k.tipo, 'data', k.data::text, 'mes', k.mes,
        'despesaId', k.despesa_id, 'mime', k.mime, 'tamanho', k.tamanho, 'criadoEm', k.criado_em)
        order by k.data desc, k.criado_em desc) from public.comprovantes k), '[]'::jsonb),
    'orcamento', (select c.orcamento from public.config c where c.id = 1)
  );
end $function$;

CREATE OR REPLACE FUNCTION public.ranch_mutar(p_senha text, p_op text, p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_st text := private.confere(p_senha);
begin
  if v_st <> 'ok' then
    return v_st;
  end if;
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
  when 'salvar_bem' then
    if p->>'id' is null then
      insert into public.patrimonio (nome, categoria, valor, data, obs)
      values (p->>'nome', p->>'categoria', (p->>'valor')::numeric, nullif(p->>'data', '')::date, nullif(p->>'obs', ''));
    else
      update public.patrimonio set nome = p->>'nome', categoria = p->>'categoria', valor = (p->>'valor')::numeric,
        data = nullif(p->>'data', '')::date, obs = nullif(p->>'obs', '')
      where id = (p->>'id')::uuid;
    end if;
  when 'excluir_bem' then
    delete from public.patrimonio where id = (p->>'id')::uuid;
  when 'add_comprovante' then
    perform private.add_comprovante(p);
  when 'excluir_comprovante' then
    delete from public.comprovantes where id = (p->>'id')::uuid;
  else
    raise exception 'operacao_invalida';
  end case;
  return 'ok';
end $function$;
