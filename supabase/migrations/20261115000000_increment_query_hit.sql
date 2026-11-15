create or replace function public.increment_query_hit(p_query text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.food_queries
     set hit_count = hit_count + 1
   where query_normalized = p_query;
$$;

revoke execute on function public.increment_query_hit(text) from public, anon, authenticated;
