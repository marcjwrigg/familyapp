-- Default new users to photo backup enabled
alter table public.profiles
  alter column photo_backup_enabled set default true;

-- Also update existing users who haven't explicitly disabled it
update public.profiles set photo_backup_enabled = true where photo_backup_enabled = false;
