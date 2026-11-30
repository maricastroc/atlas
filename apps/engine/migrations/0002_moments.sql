create table moment (
  id text primary key,
  kind text not null,
  stage text not null,
  score double precision not null,
  in_feed boolean not null,
  anchor_time timestamptz not null,
  position geography(Point, 4326) not null,
  magnitude double precision not null,
  opened_at timestamptz not null,
  updated_at timestamptz not null,
  revision integer not null,
  detected_at timestamptz not null,
  data jsonb not null
);

create index moment_anchor_time on moment (anchor_time desc);
create index moment_position on moment using gist (position);

create table moment_revision (
  id text not null references moment (id) on delete cascade,
  revision integer not null,
  recorded_at timestamptz not null,
  stage text not null,
  data jsonb not null,
  primary key (id, revision)
);
