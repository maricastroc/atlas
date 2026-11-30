create extension if not exists postgis;

create table capture (
  id bigint generated always as identity primary key,
  source text not null,
  endpoint text not null,
  fetched_at timestamptz not null,
  status integer not null,
  bytes integer not null,
  sha256 text not null,
  path text,
  observations integer not null default 0,
  changes integer not null default 0,
  unique (source, endpoint, fetched_at)
);

create table observation (
  source text not null,
  source_id text not null,
  revision integer not null,
  event_time timestamptz not null,
  position geography(Point, 4326) not null,
  depth_km double precision,
  magnitude double precision not null,
  earthquake boolean not null,
  review text not null,
  first_seen_at timestamptz not null,
  last_seen_at timestamptz not null,
  entry jsonb not null,
  primary key (source, source_id)
);

create index observation_event_time on observation (event_time desc);
create index observation_position on observation using gist (position);

create table observation_revision (
  source text not null,
  source_id text not null,
  revision integer not null,
  kind text not null,
  seen_at timestamptz not null,
  capture_id bigint not null references capture (id) on delete cascade,
  fields text[] not null,
  observation jsonb not null,
  primary key (source, source_id, revision)
);

create index observation_revision_seen_at on observation_revision (seen_at desc);
