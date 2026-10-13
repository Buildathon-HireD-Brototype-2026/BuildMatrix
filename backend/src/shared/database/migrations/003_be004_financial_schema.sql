-- BE-004: Financial Schema - Expenses, Payroll, Company Wallets, Statements & Invoices
-- Objective: Manage company expenses, employee payroll, company wallets, financial statements, and invoices.

-- ============================================================================
-- 1. EXPENSES SCHEMA
-- Stores all expenses incurred by a company.
-- ============================================================================
CREATE TABLE IF NOT EXISTS expenses (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category VARCHAR(100) NOT NULL,
  amount DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
  description TEXT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_method VARCHAR(50) NOT NULL,
  created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_expenses_company ON expenses(company_id);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_created_by ON expenses(created_by);

-- ============================================================================
-- 2. PAYROLL SCHEMA
-- Manages employee salaries and payroll payments for each company.
-- ============================================================================
CREATE TABLE IF NOT EXISTS payroll (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  employee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  basic_salary DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (basic_salary >= 0),
  allowances DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (allowances >= 0),
  deductions DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (deductions >= 0),
  net_salary DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (net_salary >= 0),
  payroll_month VARCHAR(20) NOT NULL,
  payment_status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
  payment_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payroll_company ON payroll(company_id);
CREATE INDEX IF NOT EXISTS idx_payroll_employee ON payroll(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_month ON payroll(payroll_month);
CREATE INDEX IF NOT EXISTS idx_payroll_status ON payroll(payment_status);

-- ============================================================================
-- 3. WALLET & WALLET TRANSACTIONS SCHEMA
-- Stores and manages company wallet balances and atomic transaction logs.
-- ============================================================================

-- Ensure wallets table supports company_id, currency, and status
DO $$ 
BEGIN 
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'wallets') THEN
    ALTER TABLE wallets ADD COLUMN IF NOT EXISTS company_id BIGINT REFERENCES companies(id) ON DELETE CASCADE;
    ALTER TABLE wallets ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'INR';
    ALTER TABLE wallets ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'active';
    
    -- Make driver_id nullable if it was previously NOT NULL
    ALTER TABLE wallets ALTER COLUMN driver_id DROP NOT NULL;

    -- Add unique constraint on company_id if not present
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = 'wallets_company_id_key'
    ) THEN
      BEGIN
        ALTER TABLE wallets ADD CONSTRAINT wallets_company_id_key UNIQUE (company_id);
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;
    END IF;
  ELSE
    CREATE TABLE wallets (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      company_id BIGINT UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
      driver_id BIGINT UNIQUE REFERENCES drivers(id) ON DELETE CASCADE,
      balance DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'frozen', 'closed')),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT chk_wallet_owner CHECK (company_id IS NOT NULL OR driver_id IS NOT NULL)
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_wallets_company ON wallets(company_id);
CREATE INDEX IF NOT EXISTS idx_wallets_status ON wallets(status);

-- Ensure wallet_transactions table supports balance_after and reference_id
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'wallet_transactions') THEN
    ALTER TABLE wallet_transactions ADD COLUMN IF NOT EXISTS balance_after DECIMAL(12,2);
    ALTER TABLE wallet_transactions ADD COLUMN IF NOT EXISTS reference_id VARCHAR(255);
  ELSE
    CREATE TABLE wallet_transactions (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      wallet_id BIGINT NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
      trip_id BIGINT REFERENCES trips(id) ON DELETE SET NULL,
      transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('credit', 'debit')),
      amount DECIMAL(12,2) NOT NULL CHECK (amount > 0),
      balance_after DECIMAL(12,2),
      reference_id VARCHAR(255),
      description TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_wallet_tx_wallet ON wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_type ON wallet_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_wallet_tx_ref ON wallet_transactions(reference_id);

-- ============================================================================
-- 4. STATEMENTS SCHEMA
-- Stores generated financial statements for companies.
-- ============================================================================
CREATE TABLE IF NOT EXISTS statements (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  wallet_id BIGINT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_credits DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_debits DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  closing_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_statement_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_statements_company ON statements(company_id);
CREATE INDEX IF NOT EXISTS idx_statements_wallet ON statements(wallet_id);
CREATE INDEX IF NOT EXISTS idx_statements_period ON statements(start_date, end_date);

-- ============================================================================
-- 5. INVOICES & INVOICE_ITEMS SCHEMA
-- Stores invoices generated for company-related payments and services.
-- ============================================================================
CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
  invoice_number VARCHAR(100) NOT NULL UNIQUE,
  customer_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (subtotal >= 0),
  tax_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
  discount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (discount >= 0),
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
  payment_status VARCHAR(50) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid', 'overdue')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_invoice_dates CHECK (due_date >= issue_date)
);

CREATE INDEX IF NOT EXISTS idx_invoices_company ON invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(payment_status);

CREATE TABLE IF NOT EXISTS invoice_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  quantity DECIMAL(10,2) NOT NULL DEFAULT 1.00 CHECK (quantity > 0),
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (unit_price >= 0),
  amount DECIMAL(12,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);
