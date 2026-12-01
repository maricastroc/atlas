alter table moment add column description jsonb;
alter table archive_moment add column description jsonb;

create table archive_build (
  id integer primary key default 1 check (id = 1),
  built_at timestamptz not null,
  version text not null,
  until timestamptz not null
);
