-- Seed only the contact details explicitly confirmed by the business owner.
-- Preserve any non-empty values already configured in the production settings table.
insert into public.site_settings (key, value, updated_at)
values
  ('phone', '08072164133', now()),
  ('email', 'freshcultureenterprises@gmail.com', now()),
  ('whatsapp', '08072164133', now())
on conflict (key) do update
set value = excluded.value,
    updated_at = now()
where public.site_settings.value is null
   or btrim(public.site_settings.value) = '';
