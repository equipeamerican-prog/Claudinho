-- Patrimônio do rancho: bens divididos igualmente entre os três sócios.
-- Também atualiza ranch_dados (devolve 'patrimonio') e ranch_mutar
-- (operações 'salvar_bem' e 'excluir_bem').
create table public.patrimonio (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 80),
  categoria text not null check (categoria in ('Imóvel','Veículo','Embarcação','Equipamento','Móveis','Animais','Outros')),
  valor numeric(14,2) not null check (valor >= 0),
  data date,
  obs text check (obs is null or char_length(obs) <= 200),
  criado_em timestamptz not null default now()
);
alter table public.patrimonio enable row level security;
revoke all on public.patrimonio from anon, authenticated;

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
  else
    raise exception 'operacao_invalida';
  end case;
  return 'ok';
end $function$;
