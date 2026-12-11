create index if not exists qscans_comms_call_signals_call_idx on public.qscans_comms_call_signals(call_id);
create index if not exists qscans_comms_call_signals_user_idx on public.qscans_comms_call_signals(user_id);
create index if not exists qscans_comms_contacts_contact_idx on public.qscans_comms_contacts(contact_user_id);
create index if not exists qscans_comms_messages_recipient_idx on public.qscans_comms_messages(recipient_id,created_at desc);
create index if not exists qscans_office_documents_office_idx on public.qscans_office_documents(office_id);
