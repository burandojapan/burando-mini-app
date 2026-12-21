-- Only public catalogue pictures belong here. Customers' files never enter this table.
create table public.burando_photo_index (
  sku text primary key,
  source_url text not null check (length(source_url) between 10 and 2048),
  grid text not null check (length(grid) = 1604),
  indexed_at timestamptz not null default now()
);
alter table public.burando_photo_index enable row level security;
revoke all on public.burando_photo_index from public,anon,authenticated;
grant select (sku,grid) on public.burando_photo_index to anon;
grant select, insert, update on public.burando_photo_index to service_role;

-- A product becoming hidden or changing pictures invalidates its signature immediately.
create policy public_active_catalog_photos on public.burando_photo_index
  for select to anon using (
    exists (select 1 from public.products p
      where p.code=sku and p.active is true and p.images->>0=source_url)
  );
