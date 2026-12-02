alter table archive_moment add column country_code text;

create index archive_moment_country on archive_moment (country_code);
