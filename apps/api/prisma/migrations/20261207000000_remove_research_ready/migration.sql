-- The research step is gone from the workflow: the Expert starts a call straight from Confirmed.
-- The research data link stays on the call, optional; it no longer gates anything.
-- Postgres cannot drop an enum value, so "CallStatus" is rebuilt without it. This removes a
-- value, unlike most migrations here: an API still running the old code fails if it tries to
-- mark research data ready while this lands, and nothing else changes for it.

-- Data ------------------------------------------------------------------------------

-- A call whose research data was ready is simply confirmed: the Expert may start it.
UPDATE "calls" SET "status" = 'confirmed' WHERE "status" = 'research_ready';

-- The history reads as if the step never existed: entering it is dropped, and leaving it
-- (to start, finish, reschedule or cancel the call) leaves from Confirmed.
DELETE FROM "call_status_history" WHERE "to_status" = 'research_ready';
UPDATE "call_status_history" SET "from_status" = 'confirmed' WHERE "from_status" = 'research_ready';

-- The same for what people were told: no "moved a call to Research data ready".
DELETE FROM "notifications" WHERE "type" = 'call.status_changed' AND "payload"->>'to' = 'research_ready';
UPDATE "notifications" SET "payload" = jsonb_set("payload", '{from}', '"confirmed"')
WHERE "type" = 'call.status_changed' AND "payload"->>'from' = 'research_ready';

-- The type ------------------------------------------------------------------------------

-- Every constraint that names a status, and the trigger that watches it, is rebuilt around
-- the new type.
DROP TRIGGER "calls_settle_pay" ON "calls";
ALTER TABLE "calls" DROP CONSTRAINT "calls_expert_no_overlap";
ALTER TABLE "calls" DROP CONSTRAINT "calls_expert_required_when_scheduled";
ALTER TABLE "calls" DROP CONSTRAINT "calls_paid_has_real_income";
ALTER TABLE "calls" DROP CONSTRAINT "calls_paid_has_shares";
ALTER TABLE "calls" DROP CONSTRAINT "calls_share_paid_when_banked";
ALTER TABLE "calls" DROP CONSTRAINT "calls_expert_paid_when_priced";
ALTER TABLE "calls" ALTER COLUMN "status" DROP DEFAULT;

ALTER TYPE "CallStatus" RENAME TO "CallStatus_old";
CREATE TYPE "CallStatus" AS ENUM (
  'on_scheduling', 'scheduled', 'confirmed', 'on_rescheduling', 'ongoing', 'finished',
  'invoice_submit', 'invoice_approve', 'process_to_bank', 'cancelled'
);
ALTER TABLE "calls" ALTER COLUMN "status" TYPE "CallStatus" USING "status"::text::"CallStatus";
ALTER TABLE "call_status_history"
  ALTER COLUMN "from_status" TYPE "CallStatus" USING "from_status"::text::"CallStatus",
  ALTER COLUMN "to_status" TYPE "CallStatus" USING "to_status"::text::"CallStatus";
DROP TYPE "CallStatus_old";

ALTER TABLE "calls" ALTER COLUMN "status" SET DEFAULT 'on_scheduling';

-- The database's own safety net for pay, unchanged.
CREATE TRIGGER "calls_settle_pay" BEFORE INSERT OR UPDATE OF status ON "calls"
  FOR EACH ROW EXECUTE FUNCTION calls_settle_pay();

-- Constraints, as they were, without the research step ------------------------------------

-- A booked call holds the Expert's time.
ALTER TABLE "calls"
  ADD CONSTRAINT "calls_expert_no_overlap" EXCLUDE USING gist (
    expert_id WITH =,
    tstzrange(scheduled_at, ends_at, '[)') WITH &&
  ) WHERE (
    expert_id IS NOT NULL AND status IN (
      'scheduled', 'confirmed', 'on_rescheduling', 'ongoing', 'finished',
      'invoice_submit', 'invoice_approve', 'process_to_bank'
    )
  );

ALTER TABLE "calls"
  ADD CONSTRAINT "calls_expert_required_when_scheduled" CHECK (expert_id IS NOT NULL OR status = 'on_scheduling');

-- Still not validated against older rows, as before.
ALTER TABLE "calls"
  ADD CONSTRAINT "calls_paid_has_real_income" CHECK (status <> 'process_to_bank' OR real_income IS NOT NULL) NOT VALID;

ALTER TABLE "calls"
  ADD CONSTRAINT "calls_paid_has_shares" CHECK (
    status <> 'process_to_bank' OR (manager_share_percent IS NOT NULL AND associate_share_percent IS NOT NULL)
  );

ALTER TABLE "calls"
  ADD CONSTRAINT "calls_share_paid_when_banked" CHECK (
    (manager_paid_at IS NULL AND associate_paid_at IS NULL) OR status = 'process_to_bank'
  );

ALTER TABLE "calls"
  ADD CONSTRAINT "calls_expert_paid_when_priced" CHECK (
    expert_paid_at IS NULL OR (
      expert_rate IS NOT NULL AND status IN ('finished', 'invoice_submit', 'invoice_approve', 'process_to_bank')
    )
  );
