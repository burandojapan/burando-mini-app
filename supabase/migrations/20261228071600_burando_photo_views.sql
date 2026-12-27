create table public.burando_photo_views (
 sku text primary key references public.burando_photo_index(sku) on delete cascade,
 source_url text not null,
 fingerprint text not null,
 samples jsonb not null check(jsonb_typeof(samples)='array' and jsonb_array_length(samples)<=40),
 indexed_at timestamptz not null default now()
);
alter table public.burando_photo_views enable row level security;
revoke all on public.burando_photo_views from public, anon, authenticated;
grant select(sku,samples) on public.burando_photo_views to anon,authenticated;
grant select,insert,update,delete on public.burando_photo_views to service_role;
create policy active_views on public.burando_photo_views for select to anon,authenticated using (exists(select 1 from public.products p where p.code=burando_photo_views.sku and p.active is true and p.images->>0=burando_photo_views.source_url));
