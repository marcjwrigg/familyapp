-- Push notification subscriptions per user/device
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  notify_chat boolean default true,
  notify_album boolean default true,
  notify_calendar boolean default true,
  notify_documents boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, endpoint)
);

create index idx_push_subscriptions_user_id on public.push_subscriptions(user_id);

-- Track which chat a user is actively viewing (for suppressing notifications)
create table public.user_active_chats (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  chat_id uuid references public.chats(id) on delete cascade not null,
  updated_at timestamptz default now()
);

-- RLS
alter table public.push_subscriptions enable row level security;
alter table public.user_active_chats enable row level security;

create policy "Users manage own push subscriptions"
  on public.push_subscriptions for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Users manage own active chat"
  on public.user_active_chats for all using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Trigger function to notify edge function on new message
create or replace function public.handle_new_message_notify()
returns trigger
language plpgsql
security definer
as $$
declare
  service_role_key text;
  supabase_url text := 'https://mkshqpkhyslmtroktetg.supabase.co';
begin
  -- Get service role key from vault
  select decrypted_secret into service_role_key
  from vault.decrypted_secrets
  where name = 'service_role_key'
  limit 1;

  -- Call edge function via pg_net
  perform net.http_post(
    url := supabase_url || '/functions/v1/push-notification',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', service_role_key,
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := jsonb_build_object(
      'message_id', NEW.id,
      'chat_id', NEW.chat_id,
      'sender_id', NEW.sender_id,
      'content', NEW.content,
      'type', NEW.type
    )
  );

  return NEW;
end;
$$;

-- Trigger on messages insert
create trigger on_new_message_notify
  after insert on public.messages
  for each row
  execute function public.handle_new_message_notify();
