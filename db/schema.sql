-- Portfolio storage. Apply to the Neon database before the first deploy.
-- Safe to run again: nothing here drops or rewrites data.

create table if not exists site_visitors (
  id           uuid primary key,
  -- HMAC-SHA-256 of the address and browser string. The raw values are never stored.
  -- Not unique: people on one network share it.
  address_hash text not null check (length(address_hash) = 64),
  city         text check (length(city) <= 80),
  country      text check (length(country) = 2),
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now()
);

create index if not exists site_visitors_address on site_visitors (address_hash, last_seen desc);

-- One row for each visitor for each hour (India time) in which they were seen.
create table if not exists visits (
  visitor_id uuid not null references site_visitors (id) on delete cascade,
  hour       timestamptz not null,
  primary key (visitor_id, hour)
);

create index if not exists visits_hour on visits (hour);

create table if not exists intake_messages (
  id          uuid primary key,
  name        text not null check (length(name) between 1 and 80),
  email       text not null check (length(email) between 3 and 254),
  needs       text not null,
  stage       text not null,
  timing      text not null,
  details     text not null default '' check (length(details) <= 4000),
  sender_hash text not null check (length(sender_hash) = 64),
  created_at  timestamptz not null default now(),
  emailed_at  timestamptz
);

create index if not exists intake_messages_sender on intake_messages (sender_hash, created_at desc);

-- Admin sign-in attempts, kept only long enough to enforce the limit.
create table if not exists admin_tries (
  address_hash text not null check (length(address_hash) = 64),
  tried_at     timestamptz not null
);

create index if not exists admin_tries_address on admin_tries (address_hash, tried_at);
