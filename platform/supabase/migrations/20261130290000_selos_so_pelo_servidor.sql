-- Invariante 9 (achado na auditoria): o cliente conseguia criar e alterar o próprio cartão de selos pela API.
-- Selo só entra pela retirada confirmada (restaurant_confirm_pickup, no servidor); o cliente lê.
drop policy if exists authenticated_insert_own_user_id on public.stamp_cards;
drop policy if exists authenticated_update_own_user_id on public.stamp_cards;
drop policy if exists authenticated_delete_own_user_id on public.stamp_cards;
