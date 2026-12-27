-- Nombre de alimento escrito por el usuario (español) → búsqueda de la USDA.
-- Evita volver a preguntar a Gemini por un nombre que ya se tradujo una vez.
create table public.food_aliases (
  name_normalized text primary key,             -- minúsculas, sin acentos, espacios colapsados
  display_name    text        not null,         -- tal como se escribió la primera vez
  usda_query      text        not null,         -- se resuelve con la caché food_queries
  is_beverage     boolean     not null default false,
  created_at      timestamptz not null default now(),
  constraint food_aliases_name_not_blank check (char_length(btrim(name_normalized)) > 0)
);

comment on table public.food_aliases is
  'Mapa nombre normalizado en español → término de búsqueda USDA, para añadir alimentos a mano.';

-- Solo el backend (service role) lee y escribe: sin políticas para los usuarios.
alter table public.food_aliases enable row level security;
