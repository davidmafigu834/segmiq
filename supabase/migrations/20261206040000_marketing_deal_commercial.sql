-- Marketing desk storage that the existing lead, deal, and quotation tables do not have.
-- Proposal versions stay on quotations (revision_number, parent_quotation_id, revision_note).
-- The billing payments table stays the invoice ledger. Deal invoices and receipts are separate.

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS qualification_need boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS qualification_decision boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS qualification_budget boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS qualification_interest boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS qualification_timeline boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.leads.qualification_need IS 'Marketing qualification: the need is confirmed.';
COMMENT ON COLUMN public.leads.qualification_decision IS 'Marketing qualification: the decision maker is known.';
COMMENT ON COLUMN public.leads.qualification_budget IS 'Marketing qualification: a budget exists.';
COMMENT ON COLUMN public.leads.qualification_interest IS 'Marketing qualification: the lead is interested.';
COMMENT ON COLUMN public.leads.qualification_timeline IS 'Marketing qualification: a start time is known.';

ALTER TABLE public.deals
  ADD COLUMN IF NOT EXISTS contract_value numeric(14,2),
  ADD COLUMN IF NOT EXISTS discount_approval text NOT NULL DEFAULT 'none';

ALTER TABLE public.deals
  DROP CONSTRAINT IF EXISTS deals_discount_approval_check;

ALTER TABLE public.deals
  ADD CONSTRAINT deals_discount_approval_check
  CHECK (discount_approval IN ('none', 'requested', 'approved'));

CREATE TABLE IF NOT EXISTS public.deal_service_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  deal_id uuid NOT NULL REFERENCES public.deals (id) ON DELETE CASCADE,
  name text NOT NULL,
  billing text NOT NULL DEFAULT 'once',
  price numeric(14,2) NOT NULL DEFAULT 0,
  quantity numeric(12,2) NOT NULL DEFAULT 1,
  discount_pct numeric(5,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deal_service_lines_billing_check CHECK (billing IN ('once', 'monthly', 'quarterly', 'annual', 'custom')),
  CONSTRAINT deal_service_lines_discount_check CHECK (discount_pct >= 0 AND discount_pct <= 100),
  CONSTRAINT deal_service_lines_quantity_check CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS deal_service_lines_deal_id_idx ON public.deal_service_lines (deal_id);
CREATE INDEX IF NOT EXISTS deal_service_lines_client_id_idx ON public.deal_service_lines (client_id);

CREATE TABLE IF NOT EXISTS public.deal_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  deal_id uuid NOT NULL UNIQUE REFERENCES public.deals (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'preparing',
  starts_on date,
  ends_on date,
  terms text,
  cancellation text,
  signed_on date,
  file_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deal_contracts_status_check CHECK (status IN ('preparing', 'issued', 'signed'))
);

CREATE INDEX IF NOT EXISTS deal_contracts_client_id_idx ON public.deal_contracts (client_id);

CREATE TABLE IF NOT EXISTS public.deal_commercial_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  deal_id uuid NOT NULL REFERENCES public.deals (id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  kind text NOT NULL,
  recorded_on date NOT NULL DEFAULT ((now() AT TIME ZONE 'utc')::date),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deal_commercial_payments_kind_check CHECK (kind IN ('invoice', 'received')),
  CONSTRAINT deal_commercial_payments_amount_check CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS deal_commercial_payments_deal_id_idx ON public.deal_commercial_payments (deal_id);
CREATE INDEX IF NOT EXISTS deal_commercial_payments_client_id_idx ON public.deal_commercial_payments (client_id);

ALTER TABLE public.deal_service_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deal_commercial_payments ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.deal_service_lines IS 'Services on a deal before and after a quotation. Access is through the app service role, same as deals.';
COMMENT ON TABLE public.deal_contracts IS 'One contract record per deal. This is not an e-sign file.';
COMMENT ON TABLE public.deal_commercial_payments IS 'Invoiced and received amounts on a deal. Separate from the billing payments ledger.';
