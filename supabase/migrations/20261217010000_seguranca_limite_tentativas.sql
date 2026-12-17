-- Endurecimento de segurança:
-- 1) Limite de tentativas de senha: 10 por IP (cf-connecting-ip, preenchido pelo
--    Cloudflare e não forjável) e 300 no total a cada 15 min. Sem pg_sleep, que
--    segurava conexões e permitia derrubar o banco com muitas tentativas paralelas.
-- 2) As funções devolvem 'ok' / 'senha_invalida' / 'bloqueado' em vez de lançar
--    erro, para que a tentativa falha fique registrada.
-- 3) Validação de `pagos` e `padrao`.
-- 4) Tabelas e funções futuras em public não ficam abertas ao público por padrão.

create table if not exists private.tentativas (
  ip text not null,
  em timestamptz not null default now()
);
create index if not exists tentativas_ip_em on private.tentativas (ip, em);
create index if not exists tentativas_em on private.tentativas (em);

drop function if exists public.ranch_verificar(text);
drop function if exists public.ranch_dados(text);
drop function if exists public.ranch_mutar(text, text, jsonb);
drop function if exists public.ranch_trocar_senha(text, text);
drop function if exists private.confere(text);

create function private.confere(p_senha text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_ip text := coalesce(
    nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip',
    'desconhecido');
begin
  if (select count(*) from private.tentativas t
      where t.ip = v_ip and t.em > now() - interval '15 minutes') >= 10
     or (select count(*) from private.tentativas t
      where t.em > now() - interval '15 minutes') >= 300 then
    return 'bloqueado';
  end if;
  if p_senha is not null and char_length(p_senha) <= 200 and exists (
    select 1 from private.acesso a where a.senha_hash = extensions.crypt(p_senha, a.senha_hash)
  ) then
    return 'ok';
  end if;
  insert into private.tentativas (ip) values (v_ip);
  delete from private.tentativas where em < now() - interval '1 day';
  return 'senha_invalida';
end $$;

create function public.ranch_verificar(p_senha text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  return private.confere(p_senha);
end $$;

create function public.ranch_dados(p_senha text) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
    'orcamento', (select c.orcamento from public.config c where c.id = 1)
  );
end $$;

create function public.ranch_mutar(p_senha text, p_op text, p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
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
  else
    raise exception 'operacao_invalida';
  end case;
  return 'ok';
end $$;

create function public.ranch_trocar_senha(p_senha text, p_nova text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_st text := private.confere(p_senha);
begin
  if v_st <> 'ok' then
    return v_st;
  end if;
  if char_length(coalesce(p_nova, '')) < 8 or char_length(p_nova) > 200 then
    return 'senha_curta';
  end if;
  update private.acesso set senha_hash = extensions.crypt(p_nova, extensions.gen_salt('bf', 10)) where id = 1;
  return 'ok';
end $$;

revoke all on function private.confere(text) from public, anon, authenticated;
revoke all on function public.ranch_verificar(text), public.ranch_dados(text),
  public.ranch_mutar(text, text, jsonb), public.ranch_trocar_senha(text, text) from public;
grant execute on function public.ranch_verificar(text), public.ranch_dados(text),
  public.ranch_mutar(text, text, jsonb), public.ranch_trocar_senha(text, text) to anon, authenticated;

alter table public.despesas
  add constraint despesas_padrao_ok check (padrao is null or padrao in
    ('Água','Energia','IPTU','Condomínio','Aluguel','Faxina','Marina','Internet','Piscineiro')),
  add constraint despesas_pagos_ok check (pagos is null or (
    jsonb_typeof(pagos) = 'object'
    and pg_column_size(pagos) < 500
    and (pagos - array['Matheus','Samuel','Juninho']) = '{}'::jsonb));

alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;
