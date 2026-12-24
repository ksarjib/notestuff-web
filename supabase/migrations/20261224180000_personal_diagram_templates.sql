create table public.diagram_templates (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 60),
 kind text not null check (kind in ('mermaid','flowchart')),
 source text not null check (length(source)<=20000),
 notes text not null check (length(notes)<=12000),
 tools text not null check (length(tools)<=2000),
 primary key(owner_id,name)
);
alter table public.diagram_templates enable row level security;
revoke all on public.diagram_templates from public, anon, authenticated;
grant select,insert,update,delete on public.diagram_templates to authenticated;
create policy personal_templates on public.diagram_templates for all to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
