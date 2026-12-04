create table chargers(
    id bigint generated always as identity primary key,
    name varchar(100) unique not null,
    location varchar(200) not null
);
