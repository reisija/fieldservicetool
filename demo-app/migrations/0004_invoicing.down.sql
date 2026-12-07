-- Reverts 0004. Refuses while any A2 row exists, so it can never destroy recorded money data.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM jobs) OR EXISTS (SELECT 1 FROM invoices) OR EXISTS (SELECT 1 FROM invoice_lines)
    OR EXISTS (SELECT 1 FROM payments) OR EXISTS (SELECT 1 FROM refunds) OR EXISTS (SELECT 1 FROM money_audit) THEN
    RAISE EXCEPTION '0004_invoicing.down refused: A2 tables hold rows';
  END IF;
END
$$;

drop table refunds;
drop table payments;
drop table invoice_lines;
drop table invoices;
drop table jobs;
drop table money_audit;
