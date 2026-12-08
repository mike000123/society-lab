-- ─────────────────────────────────────────────────────────────────────────────
-- Direct messaging: conversations + messages
-- ─────────────────────────────────────────────────────────────────────────────

-- One row per pair of users. The LEAST/GREATEST trick keeps participant order
-- canonical so the unique constraint works regardless of who initiates.
create table if not exists direct_conversations (
  id               uuid        primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  last_message_at  timestamptz,
  -- always store lower uuid as participant_1 for uniqueness
  participant_1_id uuid        not null references profiles(id) on delete cascade,
  participant_2_id uuid        not null references profiles(id) on delete cascade,
  requested_by_id  uuid        not null references profiles(id) on delete cascade,
  -- pending  = first message sent, recipient has not responded yet
  -- accepted = recipient approved, full chat open
  -- blocked  = recipient declined, sender messages are silently dropped
  status           text        not null default 'pending'
                   check (status in ('pending', 'accepted', 'blocked')),
  constraint participants_ordered check (participant_1_id < participant_2_id),
  constraint unique_pair unique (participant_1_id, participant_2_id)
);

create table if not exists direct_messages (
  id              uuid        primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  conversation_id uuid        not null references direct_conversations(id) on delete cascade,
  sender_id       uuid        not null references profiles(id) on delete cascade,
  content         text        not null check (char_length(content) between 1 and 4000),
  read_at         timestamptz
);

-- Indexes
create index if not exists direct_conversations_p1 on direct_conversations(participant_1_id);
create index if not exists direct_conversations_p2 on direct_conversations(participant_2_id);
create index if not exists direct_messages_conversation on direct_messages(conversation_id, created_at);
create index if not exists direct_messages_sender on direct_messages(sender_id);

-- ─── Row-level security ───────────────────────────────────────────────────────

alter table direct_conversations enable row level security;
alter table direct_messages      enable row level security;

-- Conversations: visible to both participants
drop policy if exists "dm_conv_select" on direct_conversations;
create policy "dm_conv_select"
  on direct_conversations for select
  using (participant_1_id = auth.uid() or participant_2_id = auth.uid());

-- Conversations: only the requester can open a new one
drop policy if exists "dm_conv_insert" on direct_conversations;
create policy "dm_conv_insert"
  on direct_conversations for insert
  with check (
    requested_by_id = auth.uid()
    and (participant_1_id = auth.uid() or participant_2_id = auth.uid())
  );

-- Conversations: only the *recipient* can flip status (accept / block)
drop policy if exists "dm_conv_update" on direct_conversations;
create policy "dm_conv_update"
  on direct_conversations for update
  using (
    (participant_1_id = auth.uid() or participant_2_id = auth.uid())
    and requested_by_id <> auth.uid()
  )
  with check (status in ('accepted', 'blocked'));

-- Messages: both participants can read once a conversation exists
-- (pending conversations expose all messages so the recipient sees the first one)
drop policy if exists "dm_msg_select" on direct_messages;
create policy "dm_msg_select"
  on direct_messages for select
  using (
    exists (
      select 1 from direct_conversations c
      where c.id = conversation_id
      and (c.participant_1_id = auth.uid() or c.participant_2_id = auth.uid())
    )
  );

-- Messages: requester can send the first message (status = pending).
-- Once accepted, both sides can send. Blocked conversations reject inserts.
drop policy if exists "dm_msg_insert" on direct_messages;
create policy "dm_msg_insert"
  on direct_messages for insert
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from direct_conversations c
      where c.id = conversation_id
      and (c.participant_1_id = auth.uid() or c.participant_2_id = auth.uid())
      and c.status <> 'blocked'
      -- requester can only write while pending or accepted; recipient can only write once accepted
      and (
        (c.requested_by_id = auth.uid())
        or
        (c.requested_by_id <> auth.uid() and c.status = 'accepted')
      )
    )
  );

-- ─── Realtime ─────────────────────────────────────────────────────────────────

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'direct_conversations'
  ) then
    alter publication supabase_realtime add table direct_conversations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'direct_messages'
  ) then
    alter publication supabase_realtime add table direct_messages;
  end if;
end $$;

-- ─── Helper function: upsert a conversation ensuring canonical participant order ──

create or replace function get_or_create_conversation(other_user_id uuid)
returns direct_conversations
language plpgsql security definer
as $$
declare
  me      uuid := auth.uid();
  p1      uuid := least(me, other_user_id);
  p2      uuid := greatest(me, other_user_id);
  result  direct_conversations;
begin
  -- Try existing
  select * into result
  from direct_conversations
  where participant_1_id = p1 and participant_2_id = p2;

  if found then
    return result;
  end if;

  -- Create new (pending)
  insert into direct_conversations (participant_1_id, participant_2_id, requested_by_id)
  values (p1, p2, me)
  returning * into result;

  return result;
end;
$$;
