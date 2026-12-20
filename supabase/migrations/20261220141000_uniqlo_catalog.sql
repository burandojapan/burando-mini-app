-- Only public facet labels and the supplier's model + listing identifier
-- belong on the storefront. A clearance colour may have its own price tier.
alter table public.products add column if not exists uniqlo jsonb;
create unique index if not exists burando_uniqlo_listing
  on public.products ((uniqlo->>'ref')) where uniqlo is not null;

-- Retain the verified yen price and rate separately from public item rows.
create schema if not exists burando_import;
revoke all on schema burando_import from public, anon, authenticated;
create table if not exists burando_import.uniqlo (
  ref text primary key check (ref ~ '^E[0-9]{6}-[0-9]{3}/[0-9]{2}$'),
  observed_on date not null,
  offer_until date,
  fx_date date not null,
  yen integer not null check (yen between 1 and 10000000),
  jpy_uzs numeric(12,5) not null check (jpy_uzs > 0),
  usd_uzs numeric(12,5) not null check (usd_uzs > 0),
  -- Compare before rounding or converting to cents. Never mark up retail.
  retail_usd numeric(12,2) generated always as (
    round(yen * jpy_uzs * case when yen * jpy_uzs <= 10 * usd_uzs
                              then 2::numeric else 1.5::numeric end / usd_uzs, 2)
  ) stored,
  source_title text not null,
  product jsonb not null check (jsonb_typeof(product) = 'object'),
  check (fx_date<=observed_on and (offer_until is null or offer_until>=observed_on))
);
alter table burando_import.uniqlo enable row level security;
revoke all on burando_import.uniqlo from public, anon, authenticated;
notify pgrst, 'reload schema';
