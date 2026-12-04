
create table reservations (
    id           bigint generated always as identity primary key,
    charger_id   bigint not null references chargers(id),
    driver_name  varchar(50) not null,
    start_time   timestamp with time zone not null,
    end_time     timestamp with time zone not null,
    check (end_time > start_time)
);