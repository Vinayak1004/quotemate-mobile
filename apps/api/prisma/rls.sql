-- Row-level security policies, applied AFTER `prisma migrate dev --name init`.
-- Tenant isolation: every business table is filtered by app.org_id, which is
-- bound by PrismaService.tenantTx() inside an interactive transaction.

CREATE OR REPLACE FUNCTION app_current_org()
RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.org_id', true), '')::uuid
$$;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'BusinessProfile',
    'BankAccount',
    'TaxRate',
    'Product',
    'Client',
    'NumberSequence',
    'Quotation',
    'Invoice',
    'Payment',
    'DocumentTemplate',
    'GeneratedDocument',
    'AiUsage',
    'AuditLog',
    'Membership',
    'Invitation'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);

    -- Drop pre-existing policy (idempotent re-runs).
    EXECUTE format('DROP POLICY IF EXISTS tenant_rw_%1$s ON %1$I', t);

    EXECUTE format($p$
      CREATE POLICY tenant_rw_%1$s ON %1$I
        USING ("orgId" = app_current_org())
        WITH CHECK ("orgId" = app_current_org())
    $p$, t);
  END LOOP;
END $$;
