-- D4 Modification 2: the database refuses a second active booking that overlaps the same student's time,
-- even if a bug in the server code skipped the check. The unique slot index from migration 001 stays.
CREATE TRIGGER appointment_student_clash
BEFORE INSERT ON appointments
WHEN NEW.status IN ('Pending', 'Approved') AND EXISTS (
  SELECT 1 FROM appointments
  WHERE student_id = NEW.student_id AND status IN ('Pending', 'Approved')
    AND starts_at < NEW.ends_at AND ends_at > NEW.starts_at
)
BEGIN
  SELECT RAISE(ABORT, 'Student time clash');
END;
