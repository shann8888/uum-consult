-- D4 Modification 1: the database itself refuses a status change outside the agreed flow.
-- Allowed: Pending -> Approved -> Completed, Pending -> Rejected, and a student cancelling
-- a Pending or Approved request. Any other change is stopped, even if the server code has a bug.
CREATE TRIGGER appointment_status_flow
BEFORE UPDATE OF status ON appointments
WHEN NEW.status <> OLD.status AND NOT (
  (OLD.status = 'Pending' AND NEW.status IN ('Approved', 'Rejected', 'Cancelled')) OR
  (OLD.status = 'Approved' AND NEW.status IN ('Completed', 'Cancelled'))
)
BEGIN
  SELECT RAISE(ABORT, 'Invalid consultation status change');
END;
