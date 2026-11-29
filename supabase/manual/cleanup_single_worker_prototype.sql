-- WorkerCare prototype reset: retain the known ESP32 test worker and device.
-- Review the retained codes before running. This permanently deletes old alerts
-- and all other worker records (their readings, devices, assignments and history
-- are removed by the schema's ON DELETE CASCADE relationships).

begin;

do $$
begin
  if not exists (select 1 from public.workers where worker_code = 'WC-TEST-001') then
    raise exception 'WC-TEST-001 was not found. Nothing has been deleted.';
  end if;

  if not exists (
    select 1 from public.devices
    where device_code = 'WC-ESP32-001'
      and worker_id = (select id from public.workers where worker_code = 'WC-TEST-001')
  ) then
    raise exception 'WC-ESP32-001 is not assigned to WC-TEST-001. Nothing has been deleted.';
  end if;
end $$;

-- Start the alert history fresh.
delete from public.alerts;

-- Keep only the one prototype worker. Related records cascade from workers.
delete from public.workers
where worker_code <> 'WC-TEST-001';

-- Keep only the site assigned to the retained worker.
delete from public.sites
where id <> (
  select site_id from public.workers where worker_code = 'WC-TEST-001'
)
and not exists (
  select 1 from public.workers where workers.site_id = sites.id
);

-- Ensure the retained worker has only the one intended ESP32 device.
delete from public.devices
where device_code <> 'WC-ESP32-001';

commit;

-- Verification
select
  (select count(*) from public.workers where is_active = true) as active_workers,
  (select count(*) from public.devices) as devices,
  (select count(*) from public.sites) as sites,
  (select count(*) from public.alerts) as alerts;
