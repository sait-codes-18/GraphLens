import type { GraphDataset, GraphEdge, GraphNode } from '../../../shared/types.js';

const nodes: GraphNode[] = [
  // Applications / Core Modules (3)
  {
    id: 'app-core',
    name: 'Core Banking Platform',
    type: 'Application',
    domain: 'Core Banking',
    group: 'Core Banking',
    criticality: 'high',
    owner: 'Core Ledger Engineering',
    description:
      'Primary deposit ledger module coordinating account state, customer profiles, and statement extracts.',
  },
  {
    id: 'app-payments',
    name: 'Payment Processing Hub',
    type: 'Application',
    domain: 'Payments',
    group: 'Payments',
    criticality: 'high',
    owner: 'Payments Architecture',
    description:
      'Payment orchestration module routing transfers, settlement queues, fraud checks, and balance updates.',
  },
  {
    id: 'app-cards',
    name: 'Card Authorization Engine',
    type: 'Application',
    domain: 'Cards',
    group: 'Cards',
    criticality: 'high',
    owner: 'Card Issuing Ops',
    description:
      'Low-latency authorization switch verifying cardholder balance availability and real-time fraud risk.',
  },

  // Programs / Functions (4)
  {
    id: 'prog-acctbal01',
    name: 'ACCTBAL01',
    type: 'Program',
    domain: 'Core Banking',
    group: 'Core Banking',
    criticality: 'high',
    owner: 'Core Ledger Engineering',
    description:
      'Balance inquiry function computing posted ledger funds and customer verification attributes.',
  },
  {
    id: 'prog-payproc02',
    name: 'PAYPROC02',
    type: 'Program',
    domain: 'Payments',
    group: 'Payments',
    criticality: 'high',
    owner: 'Payments Architecture',
    description:
      'Payment execution function debiting accounts, draining the payment queue, and invoking external settlement.',
  },
  {
    id: 'prog-cardauth',
    name: 'CARDAUTH',
    type: 'Program',
    domain: 'Cards',
    group: 'Cards',
    criticality: 'high',
    owner: 'Card Issuing Ops',
    description:
      'Card authorization handler evaluating available funds and calling the external fraud scoring service.',
  },
  {
    id: 'prog-stmtgen',
    name: 'STMTGEN',
    type: 'Program',
    domain: 'Core Banking',
    group: 'Core Banking',
    criticality: 'low',
    owner: 'Digital Experience',
    description:
      'Read-only periodic statement generator formatting posted account balances for customer delivery.',
  },

  // Database Tables (3)
  {
    id: 'tbl-account',
    name: 'ACCOUNT',
    type: 'Table',
    domain: 'Core Banking',
    group: 'Database',
    criticality: 'high',
    owner: 'Core Ledger DBA',
    description:
      'Master deposit account table storing ledger identifiers, currencies, and current monetary balances.',
  },
  {
    id: 'tbl-payment-queue',
    name: 'PAYMENT_QUEUE',
    type: 'Table',
    domain: 'Payments',
    group: 'Database',
    criticality: 'medium',
    owner: 'Payments DBA',
    description:
      'Pending payment instruction queue staging outbound transfers prior to settlement.',
  },
  {
    id: 'tbl-customer',
    name: 'CUSTOMER',
    type: 'Table',
    domain: 'Core Banking',
    group: 'Database',
    criticality: 'medium',
    owner: 'Customer Data Platform',
    description:
      'Customer master entity holding KYC verification state and personal profile attributes.',
  },

  // Fields / Columns (2)
  {
    id: 'fld-acct-balance',
    name: 'ACCOUNT.BALANCE',
    type: 'Field',
    domain: 'Core Banking',
    group: 'Database',
    criticality: 'high',
    owner: 'Core Ledger DBA',
    description:
      'Primary posted account ledger balance referenced across payments, authorizations, and balance rules.',
    properties: { dataType: 'DECIMAL(15,2)', nullable: false },
  },
  {
    id: 'fld-cust-data',
    name: 'CUSTOMER.DATA',
    type: 'Field',
    domain: 'Core Banking',
    group: 'Database',
    criticality: 'high',
    owner: 'Customer Data Platform',
    description:
      'Core customer KYC and routing metadata column read by balance inquiry and payment processing.',
    properties: { dataType: 'VARCHAR(256)', pii: true },
  },

  // Business Rules (2)
  {
    id: 'rule-br001',
    name: 'BR-001: Minimum Balance',
    type: 'BusinessRule',
    domain: 'Compliance',
    group: 'Governance',
    criticality: 'high',
    owner: 'Risk Policy Team',
    description:
      'Requires posted ACCOUNT.BALANCE to stay above minimum product thresholds prior to debit posting.',
  },
  {
    id: 'rule-br002',
    name: 'BR-002: Overdraft Check',
    type: 'BusinessRule',
    domain: 'Core Banking',
    group: 'Governance',
    criticality: 'high',
    owner: 'Retail Credit Risk',
    description:
      'Evaluates ACCOUNT.BALANCE against authorized overdraft limits before approving card or payment debits.',
  },

  // External Services (2)
  {
    id: 'ext-fedwire',
    name: 'Fedwire Clearing API',
    type: 'ExternalService',
    domain: 'External',
    group: 'External Services',
    criticality: 'high',
    owner: 'External Rail Integrations',
    description:
      'External interbank settlement gateway receiving real-time wire clearing instructions from PAYPROC02.',
  },
  {
    id: 'ext-fraud-api',
    name: 'Fraud Scoring Service',
    type: 'ExternalService',
    domain: 'External',
    group: 'External Services',
    criticality: 'high',
    owner: 'Financial Crime & Risk',
    description:
      'External real-time risk scoring API invoked during payment execution and card authorization.',
  },
];

const rawEdges: Array<[string, string, string]> = [
  // Module -> Function / Database ownership (8)
  ['app-core', 'prog-acctbal01', 'CONTAINS'],
  ['app-core', 'prog-stmtgen', 'CONTAINS'],
  ['app-core', 'tbl-account', 'USES'],
  ['app-core', 'tbl-customer', 'USES'],
  ['app-payments', 'prog-payproc02', 'CONTAINS'],
  ['app-payments', 'tbl-payment-queue', 'USES'],
  ['app-payments', 'tbl-account', 'USES'],
  ['app-cards', 'prog-cardauth', 'CONTAINS'],

  // Table -> Field structure (2)
  ['tbl-account', 'fld-acct-balance', 'CONTAINS'],
  ['tbl-customer', 'fld-cust-data', 'CONTAINS'],

  // Function -> Function, Data & External Services (11)
  ['prog-acctbal01', 'fld-acct-balance', 'READS'],
  ['prog-acctbal01', 'fld-cust-data', 'READS'],
  ['prog-payproc02', 'fld-acct-balance', 'WRITES'],
  ['prog-payproc02', 'tbl-payment-queue', 'READS'],
  ['prog-payproc02', 'fld-cust-data', 'READS'],
  ['prog-payproc02', 'ext-fedwire', 'CALLS'],
  ['prog-payproc02', 'ext-fraud-api', 'CALLS'],
  ['prog-cardauth', 'prog-acctbal01', 'CALLS'],
  ['prog-cardauth', 'fld-acct-balance', 'READS'],
  ['prog-cardauth', 'ext-fraud-api', 'CALLS'],
  ['prog-stmtgen', 'fld-acct-balance', 'READS'],

  // Business Rule dependencies (2)
  ['rule-br001', 'fld-acct-balance', 'DEPENDS_ON'],
  ['rule-br002', 'fld-acct-balance', 'DEPENDS_ON'],
];

const edges: GraphEdge[] = rawEdges.map(([source, target, type], index) => ({
  id: `edge-${String(index + 1).padStart(3, '0')}`,
  source,
  target,
  type,
  label: type,
}));

export const DEMO_DATASET: GraphDataset = {
  name: 'CoreBank Enterprise Mock Graph',
  description:
    'Presentation-ready legacy architecture mock dataset spanning core modules, functions, database tables/fields, business rules, and external services.',
  nodes,
  edges,
};
