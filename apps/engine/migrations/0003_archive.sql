create table archive_moment (
  id text primary key,
  kind text not null,
  score double precision not null,
  in_feed boolean not null,
  anchor_time timestamptz not null,
  position geography(Point, 4326) not null,
  magnitude double precision not null,
  data jsonb not null
);

create index archive_moment_anchor_time on archive_moment (anchor_time);
create index archive_moment_magnitude on archive_moment (magnitude desc);
create index archive_moment_position on archive_moment using gist (position);
create index archive_moment_day on archive_moment ((extract(month from anchor_time at time zone 'UTC')), (extract(day from anchor_time at time zone 'UTC')));
