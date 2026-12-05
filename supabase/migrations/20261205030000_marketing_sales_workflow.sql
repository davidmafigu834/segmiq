-- Marketing agency sales workflow.
-- Companies opt in. Existing deal stages and other companies' presets are not rewritten.

ALTER TABLE public.clients
  DROP CONSTRAINT IF EXISTS clients_sales_workflow_preset_check;

ALTER TABLE public.clients
  ADD CONSTRAINT clients_sales_workflow_preset_check
  CHECK (sales_workflow_preset IN ('GENERAL_TRADES', 'SOLAR_INSTALLATION', 'MARKETING_AGENCY'));

COMMENT ON COLUMN public.clients.sales_workflow_preset IS
  'Sales pipeline preset. GENERAL_TRADES keeps the existing deal stages. SOLAR_INSTALLATION derives the solar pre-sale workflow. MARKETING_AGENCY presents the marketing company sales workflow on the same records. Not applied automatically.';
