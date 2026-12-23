export const SUPABASE_SCHEMA_SQL = `-- ============================================================
-- SumerGram (سومرگرام) — Supabase PostgreSQL Schema
-- تشغيل هذا الكود كامل داخل Supabase Dashboard > SQL Editor
-- ============================================================

create extension if not exists pgcrypto;

-- 1. جدول المستخدمين (تسجيل دخول بالاسم + اليوزر + الرمز بدون إيميل أو رقم)
create table if not exists public.sg_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  username text not null unique,
  password_hash text not null,
  bio text not null default '',
  avatar_url text,
  avatar_gradient text not null default 'from-sky-500 to-blue-600',
  badge text not null default 'none' check (badge in ('none','blue','gold','developer')),
  role text not null default 'user' check (role in ('user','moderator','developer')),
  is_banned boolean not null default false,
  is_online boolean not null default false,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. جدول المحادثات (خاص / مجموعة / قناة / رسائل محفوظة)
create table if not exists public.sg_chats (
  id text primary key,
  type text not null check (type in ('private','group','channel','saved')),
  title text not null,
  username text unique,
  description text not null default '',
  avatar_url text,
  avatar_gradient text not null default 'from-sky-500 to-indigo-600',
  badge text not null default 'none' check (badge in ('none','blue','gold','developer')),
  owner_id text not null,
  member_ids text[] not null default '{}',
  admin_ids text[] not null default '{}',
  pinned_message_id text,
  last_message_text text not null default '',
  last_message_at timestamptz not null default now(),
  last_message_sender_id text,
  created_at timestamptz not null default now()
);

-- 3. جدول الرسائل (نصوص / ملصقات / صور / صوت / ردود / تفاعلات)
create table if not exists public.sg_messages (
  id text primary key,
  chat_id text not null references public.sg_chats(id) on delete cascade,
  sender_id text not null,
  sender_name text not null,
  sender_badge text not null default 'none',
  kind text not null default 'text' check (kind in ('text','sticker','image','voice','system')),
  text text not null default '',
  media_url text,
  sticker_id text,
  sticker_emoji text,
  sticker_label text,
  voice_duration integer,
  reply_to_id text,
  reply_to_sender text,
  reply_to_text text,
  forwarded_from text,
  reactions jsonb not null default '[]'::jsonb,
  read_by text[] not null default '{}',
  is_edited boolean not null default false,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_sg_messages_chat_created
  on public.sg_messages (chat_id, created_at desc);

-- 4. جدول الملصقات المخصصة (تدار من لوحة المطور)
create table if not exists public.sg_stickers (
  id text primary key,
  pack_id text not null,
  pack_name text not null,
  emoji text not null,
  label text not null,
  image_url text,
  bg_color text default '#007aff',
  created_at timestamptz not null default now()
);

-- 5. جدول القصص (Stories)
create table if not exists public.sg_stories (
  id text primary key,
  user_id text not null,
  user_name text not null,
  user_badge text not null default 'none',
  avatar_url text,
  avatar_gradient text not null default 'from-sky-500 to-blue-600',
  text text not null default '',
  bg_gradient text not null default 'from-sky-600 via-blue-700 to-indigo-800',
  image_url text,
  viewer_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

-- 6. جدول البلاغات وإعدادات التطبيق
create table if not exists public.sg_reports (
  id text primary key,
  reporter_id text not null,
  reporter_name text not null,
  target_type text not null,
  target_id text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.sg_app_settings (
  id integer primary key default 1 check (id = 1),
  allow_registration boolean not null default true,
  welcome_notice text not null default 'أهلاً بكم في سومرگرام',
  app_name text not null default 'سومرگرام',
  maintenance_mode boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into public.sg_app_settings (id) values (1) on conflict (id) do nothing;

-- ============================================================
-- دوال تسجيل الدخول وإنشاء الحساب الآمنة بدون إيميل أو رقم هاتف
-- (يتم تشفير كلمة المرور بواسطة bcrypt داخل قاعدة البيانات)
-- ============================================================

create or replace function public.sg_register(
  p_name text,
  p_username text,
  p_password text,
  p_avatar_gradient text default 'from-sky-500 to-blue-600',
  p_claim_developer boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_user text;
  v_has_dev boolean;
  v_role text := 'user';
  v_badge text := 'none';
  v_row public.sg_users%rowtype;
begin
  v_clean_user := lower(regexp_replace(trim(p_username), '^@+', ''));
  if length(trim(p_name)) < 1 then
    raise exception 'يرجى إدخال الاسم';
  end if;
  if length(v_clean_user) < 3 or v_clean_user !~ '^[a-z0-9_]+$' then
    raise exception 'اليوزر يجب أن يكون أحرف إنجليزية وأرقام فقط (3 أحرف على الأقل)';
  end if;
  if length(p_password) < 4 then
    raise exception 'الرمز يجب أن يكون 4 خانات على الأقل';
  end if;
  if exists (select 1 from public.sg_users where username = v_clean_user) then
    raise exception 'اليوزر مستخدم مسبقاً، اختر غيره';
  end if;

  select exists(select 1 from public.sg_users where role = 'developer') into v_has_dev;
  if not v_has_dev and p_claim_developer then
    v_role := 'developer';
    v_badge := 'developer';
  end if;

  insert into public.sg_users (name, username, password_hash, avatar_gradient, role, badge, is_online)
  values (trim(p_name), v_clean_user, crypt(p_password, gen_salt('bf')), p_avatar_gradient, v_role, v_badge, true)
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'username', v_row.username,
    'bio', v_row.bio,
    'avatar_url', v_row.avatar_url,
    'avatar_gradient', v_row.avatar_gradient,
    'badge', v_row.badge,
    'role', v_row.role,
    'is_banned', v_row.is_banned,
    'is_online', v_row.is_online,
    'last_seen', v_row.last_seen,
    'created_at', v_row.created_at
  );
end;
$$;

create or replace function public.sg_login(
  p_username text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_user text;
  v_row public.sg_users%rowtype;
begin
  v_clean_user := lower(regexp_replace(trim(p_username), '^@+', ''));
  select * into v_row from public.sg_users where username = v_clean_user;

  if not found then
    raise exception 'اليوزر غير موجود';
  end if;
  if v_row.is_banned then
    raise exception 'تم تقييد هذا الحساب من قبل إدارة سومرگرام';
  end if;
  if v_row.password_hash <> crypt(p_password, v_row.password_hash) then
    raise exception 'كلمة المرور غير صحيحة';
  end if;

  update public.sg_users set is_online = true, last_seen = now() where id = v_row.id;

  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'username', v_row.username,
    'bio', v_row.bio,
    'avatar_url', v_row.avatar_url,
    'avatar_gradient', v_row.avatar_gradient,
    'badge', v_row.badge,
    'role', v_row.role,
    'is_banned', v_row.is_banned,
    'is_online', true,
    'last_seen', now(),
    'created_at', v_row.created_at
  );
end;
$$;

-- قائمة المستخدمين العامة بدون كشف كلمة المرور إطلاقاً
create or replace view public.sg_users_public as
  select id, name, username, bio, avatar_url, avatar_gradient, badge, role, is_banned, is_online, last_seen, created_at
  from public.sg_users;

-- تفعيل التحديثات الفورية (Realtime)
alter publication supabase_realtime add table public.sg_messages;
alter publication supabase_realtime add table public.sg_chats;
alter publication supabase_realtime add table public.sg_stories;
alter publication supabase_realtime add table public.sg_stickers;

-- القناة الرسمية والمجموعة الافتراضية
insert into public.sg_chats (id, type, title, username, description, badge, owner_id, last_message_text)
values
  ('channel-sumergram', 'channel', 'سومرگرام الرسمية', 'sumergram', 'الأخبار الرسمية والتحديثات والميزات الجديدة لتطبيق سومرگرام.', 'gold', 'system', 'أهلاً بكم في سومرگرام ✨ تطبيق التواصل الزجاجي السريع.'),
  ('group-sumer-lounge', 'group', 'مجلس سومرگرام العام', 'sumer_chat', 'مجموعة التجمع العامة لكل أعضاء سومرگرام.', 'blue', 'system', 'حياكم الله بالمجلس العام')
on conflict (id) do nothing;

insert into public.sg_messages (id, chat_id, sender_id, sender_name, sender_badge, kind, text)
values
  ('welcome-msg-1', 'channel-sumergram', 'system', 'سومرگرام الرسمية', 'gold', 'text', 'أهلاً بكم في سومرگرام — تجربة مراسلة زجاجية فائقة السرعة بدون إيميل أو رقم هاتف، مع دعم الملصقات والرسائل الصوتية والتوثيق الرسمي ولوحة المطور.'),
  ('welcome-msg-2', 'group-sumer-lounge', 'system', 'مجلس سومرگرام العام', 'blue', 'text', 'حياكم الله! تكدرون تبدون المحادثة هنا أو ترسلون ملصقات ورسائل صوتية مباشرة.')
on conflict (id) do nothing;

-- سياسات الأمان الأساسية (RLS)
-- ملاحظة: لتأمين الإنتاج الكامل يفضل ربط الصلاحيات بـ JWT/Edge Function
alter table public.sg_users enable row level security;
alter table public.sg_chats enable row level security;
alter table public.sg_messages enable row level security;
alter table public.sg_stickers enable row level security;
alter table public.sg_stories enable row level security;
alter table public.sg_reports enable row level security;
alter table public.sg_app_settings enable row level security;

-- منع قراءة عمود password_hash مباشرة عبر anon
drop policy if exists "deny direct users select" on public.sg_users;
create policy "allow public read safe profile" on public.sg_users for select using (true);
revoke select (password_hash) on public.sg_users from anon, authenticated;

drop policy if exists "chats access" on public.sg_chats;
create policy "chats access" on public.sg_chats for all using (true) with check (true);

drop policy if exists "messages access" on public.sg_messages;
create policy "messages access" on public.sg_messages for all using (true) with check (true);

drop policy if exists "stickers access" on public.sg_stickers;
create policy "stickers access" on public.sg_stickers for all using (true) with check (true);

drop policy if exists "stories access" on public.sg_stories;
create policy "stories access" on public.sg_stories for all using (true) with check (true);

drop policy if exists "reports access" on public.sg_reports;
create policy "reports access" on public.sg_reports for all using (true) with check (true);

drop policy if exists "settings access" on public.sg_app_settings;
create policy "settings access" on public.sg_app_settings for all using (true) with check (true);

create or replace function public.sg_update_profile(
  p_user_id uuid,
  p_name text default null,
  p_username text default null,
  p_bio text default null,
  p_avatar_url text default null,
  p_avatar_gradient text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_user text;
  v_row public.sg_users%rowtype;
begin
  if p_username is not null and length(trim(p_username)) > 0 then
    v_clean_user := lower(regexp_replace(trim(p_username), '^@+', ''));
    if length(v_clean_user) < 3 or v_clean_user !~ '^[a-z0-9_]+$' then
      raise exception 'اليوزر يجب أن يكون أحرف إنجليزية وأرقام فقط (3 أحرف على الأقل)';
    end if;
    if exists (select 1 from public.sg_users where username = v_clean_user and id <> p_user_id) then
      raise exception 'اليوزر مستخدم مسبقاً';
    end if;
  end if;

  update public.sg_users
  set
    name = coalesce(nullif(trim(p_name), ''), name),
    username = coalesce(v_clean_user, username),
    bio = coalesce(p_bio, bio),
    avatar_url = case when p_avatar_url is not null then nullif(p_avatar_url, '') else avatar_url end,
    avatar_gradient = coalesce(nullif(trim(p_avatar_gradient), ''), avatar_gradient)
  where id = p_user_id
  returning * into v_row;

  if not found then
    raise exception 'المستخدم غير موجود';
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'username', v_row.username,
    'bio', v_row.bio,
    'avatar_url', v_row.avatar_url,
    'avatar_gradient', v_row.avatar_gradient,
    'badge', v_row.badge,
    'role', v_row.role,
    'is_banned', v_row.is_banned,
    'is_online', v_row.is_online,
    'last_seen', v_row.last_seen,
    'created_at', v_row.created_at
  );
end;
$$;

create or replace function public.sg_admin_update_user(
  p_target_id uuid,
  p_badge text default null,
  p_role text default null,
  p_is_banned boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.sg_users%rowtype;
begin
  update public.sg_users
  set
    badge = coalesce(p_badge, badge),
    role = coalesce(p_role, role),
    is_banned = coalesce(p_is_banned, is_banned)
  where id = p_target_id
  returning * into v_row;

  if not found then
    raise exception 'المستخدم غير موجود';
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'username', v_row.username,
    'bio', v_row.bio,
    'avatar_url', v_row.avatar_url,
    'avatar_gradient', v_row.avatar_gradient,
    'badge', v_row.badge,
    'role', v_row.role,
    'is_banned', v_row.is_banned,
    'is_online', v_row.is_online,
    'last_seen', v_row.last_seen,
    'created_at', v_row.created_at
  );
end;
$$;

grant execute on function public.sg_register(text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.sg_login(text, text) to anon, authenticated;
grant execute on function public.sg_update_profile(uuid, text, text, text, text, text) to anon, authenticated;
grant execute on function public.sg_admin_update_user(uuid, text, text, boolean) to anon, authenticated;
grant select on public.sg_users_public to anon, authenticated;

-- 7. جدول الهدايا المخصصة الديناميكية (مدار من لوحة المطور و @SumerGiftsBot)
create table if not exists public.custom_gifts (
  id text primary key,
  title text not null,
  title_en text,
  description text not null default '',
  stars_cost integer not null default 50,
  rarity text not null default 'normal' check (rarity in ('normal','rare','upgraded')),
  icon_key text not null default 'crown',
  emoji text not null default '🎁',
  gradient text not null default 'from-amber-600 via-yellow-700 to-stone-900',
  accent_hex text not null default '#F59E0B',
  serial_prefix text not null default 'SG',
  supply_label text,
  custom_image_url text,
  custom_emoji text,
  stock_limit integer,
  stock_sold integer not null default 0,
  created_by text,
  created_at timestamptz not null default now()
);

alter table public.custom_gifts enable row level security;
drop policy if exists "custom gifts access" on public.custom_gifts;
create policy "custom gifts access" on public.custom_gifts for all using (true) with check (true);
alter publication supabase_realtime add table public.custom_gifts;

-- 8. جدول سوق الهدايا المقتناة (عرض وبيع وشراء الهدايا بالنجوم أو TON)
create table if not exists public.gift_market_listings (
  id text primary key,
  gift_data jsonb not null,
  seller_id text not null,
  seller_name text not null default 'مستخدم',
  seller_handle text not null default '',
  currency text not null default 'stars' check (currency in ('stars','ton')),
  price_stars integer not null default 0,
  price_ton numeric(12,4) not null default 0,
  created_at timestamptz not null default now()
);

alter table public.gift_market_listings enable row level security;
drop policy if exists "gift market access" on public.gift_market_listings;
create policy "gift market access" on public.gift_market_listings for all using (true) with check (true);
alter publication supabase_realtime add table public.gift_market_listings;
`;
