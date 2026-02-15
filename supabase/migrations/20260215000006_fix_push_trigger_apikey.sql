-- Fix: add missing apikey header required by Supabase API gateway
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
