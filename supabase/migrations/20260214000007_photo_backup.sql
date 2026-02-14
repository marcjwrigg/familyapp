-- Add photo backup toggle to profiles
alter table public.profiles
  add column photo_backup_enabled boolean default false;
