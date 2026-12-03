create extension if not exists pgcrypto;
create type tx_type as enum ('INCOME','EXPENSE');
create type tx_status as enum ('PENDING','COMPLETED');
create table users(id uuid primary key default gen_random_uuid(),name text not null,email text unique not null,password_hash text not null,created_at timestamptz default now());
create table accounts(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,name text not null,initial_balance numeric(12,2) not null default 0);
create table categories(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,name text not null,type tx_type not null,color text default '#F5C842');
create table transactions(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,account_id uuid references accounts(id) on delete set null,category_id uuid references categories(id) on delete set null,description text not null,amount numeric(10,2) not null check(amount>0),type tx_type not null,date timestamptz not null default now(),status tx_status not null default 'COMPLETED');
create table goals(id uuid primary key default gen_random_uuid(),user_id uuid not null references users(id) on delete cascade,title text not null,target_amount numeric(12,2) not null,current_amount numeric(12,2) not null default 0,deadline date);
create index on transactions(user_id,date);
