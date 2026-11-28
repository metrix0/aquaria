create table public.aquaria_saved_worlds (
 owner uuid not null references auth.users(id) on delete cascade,
 id text not null, name text not null, modified bigint not null,
 snapshot jsonb not null, primary key(owner,id)
);
alter table public.aquaria_saved_worlds enable row level security;
revoke all on public.aquaria_saved_worlds from anon, authenticated;
grant select, insert, update on public.aquaria_saved_worlds to authenticated;
create policy own_worlds on public.aquaria_saved_worlds for all to authenticated
 using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
alter table aquaria_private.rooms add column opening_world jsonb, add column host_key uuid;
create function public.aquaria_host_world(initial_world jsonb, secret uuid) returns jsonb
language sql security definer set search_path='' as $$
 insert into aquaria_private.rooms(opening_world,host_key) values(initial_world,secret)
 returning jsonb_build_object('id',id,'topic',topic_id,'worldVersion',world_version,'revision',0,'tiles','[]'::jsonb)
$$;
create function public.aquaria_opening_world(invite uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select opening_world from aquaria_private.rooms where id=invite
$$;
create function public.aquaria_close_world(invite uuid, secret uuid) returns void
language sql security definer set search_path='' as $$
 delete from aquaria_private.rooms where id=invite and host_key=secret
$$;
revoke all on function public.aquaria_host_world(jsonb,uuid),public.aquaria_opening_world(uuid),public.aquaria_close_world(uuid,uuid) from public;
grant execute on function public.aquaria_host_world(jsonb,uuid),public.aquaria_opening_world(uuid),public.aquaria_close_world(uuid,uuid) to anon,authenticated;
