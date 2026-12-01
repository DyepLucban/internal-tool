-- Client Project Tracker — demo seed data.
-- Relative dates (current_date - N / current_date + N) keep the scenarios fresh
-- on every re-seed. Truncating first keeps this seed idempotent.

truncate table status_events, milestones, projects restart identity cascade;

insert into projects (name, client, description, deadline, status) values
  ('Wind Farm Monitoring', 'Kestrel Energy', 'IoT sensor and telemetry pipeline for the Altamaha wind farm.', current_date + 60, 'in_progress'),
  ('SCADA Security Audit', 'Kestrel Energy', 'Posture assessment and remediation plan for the SCADA fleet.', current_date - 15, 'completed'),
  ('Patient Portal Redesign', 'Lumen Health', 'Patient-facing appointment portal redesign.', current_date + 40, 'on_hold'),
  ('Telehealth Scheduling API', 'Lumen Health', 'Scheduling service for telehealth visits.', null, 'planning'),
  ('Warehouse Barcode Rollout', 'Aster Logistics', 'Barcode scanning rollout across the Memphis hub.', current_date - 30, 'in_progress'),
  ('Last-Mile Route Optimization', 'Aster Logistics', 'Route planning software for last-mile delivery.', current_date + 25, 'in_progress'),
  ('POS Migration', 'Northwind Retail', 'Point-of-sale platform migration.', current_date + 50, 'in_progress'),
  ('Store Launch Program', 'Northwind Retail', 'Program to launch twelve new store locations.', current_date + 90, 'planning');

insert into milestones (project_id, title, due_date, completed_at) values
  (
    (select id from projects where name = 'Wind Farm Monitoring'),
    'Sensor array installed',
    current_date - 2,
    now() - interval '12 days'
  ),
  (
    (select id from projects where name = 'Wind Farm Monitoring'),
    'Data ingestion pipeline',
    current_date + 20,
    null
  ),
  (
    (select id from projects where name = 'SCADA Security Audit'),
    'Vulnerability assessment',
    current_date - 10,
    now() - interval '18 days'
  ),
  (
    (select id from projects where name = 'SCADA Security Audit'),
    'Remediation verification',
    current_date - 5,
    now() - interval '12 days'
  ),
  (
    (select id from projects where name = 'Patient Portal Redesign'),
    'Accessibility audit',
    current_date + 12,
    now() - interval '6 days'
  ),
  (
    (select id from projects where name = 'Patient Portal Redesign'),
    'Design system refresh',
    current_date + 28,
    null
  ),
  (
    (select id from projects where name = 'Warehouse Barcode Rollout'),
    'Scanner hardware procurement',
    current_date - 20,
    now() - interval '25 days'
  ),
  (
    (select id from projects where name = 'Warehouse Barcode Rollout'),
    'Label printer rollout',
    current_date - 10,
    null
  ),
  (
    (select id from projects where name = 'Last-Mile Route Optimization'),
    'Route engine prototype',
    current_date + 8,
    now() - interval '15 days'
  ),
  (
    (select id from projects where name = 'Last-Mile Route Optimization'),
    'Driver app beta',
    current_date + 18,
    null
  ),
  (
    (select id from projects where name = 'POS Migration'),
    'Legacy system decommission',
    current_date - 3,
    null
  ),
  (
    (select id from projects where name = 'POS Migration'),
    'Parallel run validation',
    current_date + 22,
    null
  ),
  (
    (select id from projects where name = 'Store Launch Program'),
    'Location fit assessments',
    current_date + 40,
    null
  ),
  (
    (select id from projects where name = 'Store Launch Program'),
    'Hiring ramp',
    current_date + 60,
    null
  );

insert into status_events (project_id, from_status, to_status, note, created_at) values
  (
    (select id from projects where name = 'Wind Farm Monitoring'),
    'planning',
    'in_progress',
    'Kickoff complete',
    now() - interval '10 days'
  ),
  (
    (select id from projects where name = 'SCADA Security Audit'),
    'planning',
    'in_progress',
    'Kickoff complete',
    now() - interval '30 days'
  ),
  (
    (select id from projects where name = 'SCADA Security Audit'),
    'in_progress',
    'completed',
    'Audit passed, remediation verified',
    now() - interval '12 days'
  ),
  (
    (select id from projects where name = 'Patient Portal Redesign'),
    'in_progress',
    'on_hold',
    'Vendor dependency slipped',
    now() - interval '5 days'
  ),
  (
    (select id from projects where name = 'Warehouse Barcode Rollout'),
    'planning',
    'in_progress',
    'Kickoff complete',
    now() - interval '20 days'
  ),
  (
    (select id from projects where name = 'Last-Mile Route Optimization'),
    'planning',
    'in_progress',
    'Discovery finished',
    now() - interval '3 days'
  ),
  (
    (select id from projects where name = 'POS Migration'),
    'planning',
    'in_progress',
    'Kickoff complete',
    now() - interval '6 days'
  );
