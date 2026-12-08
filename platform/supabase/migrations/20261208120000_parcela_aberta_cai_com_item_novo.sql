-- Reteste 08/12: quem abre "Fechar conta", volta e pede mais via a parcela velha ("Sua parte R$ 32,00" com R$ 50,00 seus).
-- Item novo, cancelado ou com preço mudado invalida as parcelas abertas da mesa; a próxima divisão sai do saldo atual.
-- Valor fixo não depende dos itens e fica. Parcela já em pagamento (pending_payment) também fica: a cobrança existe.

create or replace function private.resplit_on_bill_change() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if tg_op = 'UPDATE' and old.total_price_cents is not distinct from new.total_price_cents
     and (old.status = 'cancelled') = (new.status = 'cancelled') then
    return null;
  end if;
  update public.bill_shares b set status = 'superseded', updated_at = now()
    from public.orders o
    where o.id = new.order_id and b.table_session_id = o.table_session_id
      and b.status = 'open' and b.mode <> 'fixed_amount';
  return null;
end $$;
revoke all on function private.resplit_on_bill_change() from public, anon, authenticated;

drop trigger if exists trg_resplit_on_bill_change on public.order_items;
create trigger trg_resplit_on_bill_change after insert or update of status, total_price_cents on public.order_items
  for each row execute function private.resplit_on_bill_change();
