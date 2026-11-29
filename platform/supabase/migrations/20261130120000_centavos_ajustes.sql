-- F2-1, fase A: ajustes finais.
-- A função de troca de texto é ferramenta de migração: ninguém de fora executa.
revoke all on function private.patch_function_text(regprocedure, text[]) from public, anon, authenticated;
-- O preço em reais já era obrigatório; o par em centavos também passa a ser (o gatilho preenche).
alter table public.menu_items alter column price_cents set not null;
