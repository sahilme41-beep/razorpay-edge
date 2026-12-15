/**
 * Types for the Razorpay entities this package covers.
 *
 * Amounts are always in the smallest currency unit (paise for INR), and
 * timestamps are Unix seconds, exactly as the Razorpay API sends them.
 * Fields Razorpay may add later still arrive at runtime; only the types lag.
 */

/**
 * Up to 15 key-value pairs you attach to an entity.
 * Razorpay sends `[]` instead of `{}` when there are none; reading a key
 * from either gives `undefined`, so the record type holds in practice.
 */
export type Notes = Record<string, string | number>;

/** A Unix timestamp in seconds, or a Date that this package converts for you. */
export type Timestamp = number | Date;

export interface Collection<T> {
  entity: "collection";
  count: number;
  items: T[];
}

export interface ListParams {
  /** Only entities created at or after this time. */
  from?: Timestamp;
  /** Only entities created at or before this time. */
  to?: Timestamp;
  /** Page size, 1 to 100. Razorpay's default is 10. */
  count?: number;
  /** Number of entities to skip, for paging. */
  skip?: number;
}

// ---------------------------------------------------------------- orders

export type OrderStatus = "created" | "attempted" | "paid";

export interface Order {
  id: string;
  entity: "order";
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt: string | null;
  offer_id: string | null;
  status: OrderStatus;
  attempts: number;
  notes: Notes;
  created_at: number;
  partial_payment?: boolean;
}

export interface OrderCreateParams {
  /** Amount in the smallest currency unit, e.g. 50000 for ₹500. */
  amount: number;
  /** ISO currency code. Defaults to INR, like the official SDK. */
  currency?: string;
  /** Your own reference, up to 40 characters. */
  receipt?: string;
  notes?: Notes;
  partial_payment?: boolean;
  first_payment_min_amount?: number;
  [key: string]: unknown;
}

export interface OrderListParams extends ListParams {
  /** 1 to return only orders with an authorized payment. */
  authorized?: 0 | 1 | boolean;
  receipt?: string;
  "expand[]"?: "payments" | "payments.card" | "transfers" | ("payments" | "payments.card" | "transfers")[];
}

// ---------------------------------------------------------------- payments

export type PaymentStatus = "created" | "authorized" | "captured" | "refunded" | "failed";

export type PaymentMethod =
  | "card"
  | "netbanking"
  | "wallet"
  | "emi"
  | "upi"
  | "cardless_emi"
  | "paylater"
  | "bank_transfer"
  | "emandate"
  | "nach"
  | (string & {});

export interface Payment {
  id: string;
  entity: "payment";
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: PaymentMethod;
  order_id: string | null;
  invoice_id: string | null;
  description: string | null;
  international: boolean;
  refund_status: null | "partial" | "full";
  amount_refunded: number;
  captured: boolean;
  email: string;
  contact: string;
  customer_id?: string | null;
  token_id?: string | null;
  card_id: string | null;
  bank: string | null;
  wallet: string | null;
  vpa: string | null;
  fee: number | null;
  tax: number | null;
  error_code: string | null;
  error_description: string | null;
  error_source: string | null;
  error_step: string | null;
  error_reason: string | null;
  acquirer_data?: Record<string, unknown>;
  notes: Notes;
  created_at: number;
  [key: string]: unknown;
}

export interface PaymentListParams extends ListParams {
  "expand[]"?: "card" | "emi" | "offers" | ("card" | "emi" | "offers")[];
}

export interface PaymentFetchParams {
  "expand[]"?: "card" | "emi" | "offers" | ("card" | "emi" | "offers")[];
}

export interface PaymentRefundParams {
  /** Amount to refund in the smallest unit. Leave out for a full refund. */
  amount?: number;
  speed?: "normal" | "optimum";
  notes?: Notes;
  receipt?: string;
}

// ---------------------------------------------------------------- refunds

export interface Refund {
  id: string;
  entity: "refund";
  amount: number;
  currency: string;
  payment_id: string;
  status: "pending" | "processed" | "failed";
  speed_requested: "normal" | "optimum";
  speed_processed: "normal" | "instant" | null;
  receipt: string | null;
  batch_id: string | null;
  acquirer_data?: Record<string, unknown>;
  notes: Notes;
  created_at: number;
}

export interface RefundListParams extends ListParams {
  /** Only refunds of this payment. */
  payment_id?: string;
}

// ---------------------------------------------------------------- customers

export interface Customer {
  id: string;
  entity: "customer";
  name: string;
  email: string | null;
  contact: string | null;
  gstin: string | null;
  notes: Notes;
  created_at: number;
}

export interface CustomerCreateParams {
  name: string;
  email?: string;
  contact?: string;
  gstin?: string;
  /** "0" returns the existing customer instead of failing when the email/contact is taken. */
  fail_existing?: "0" | "1";
  notes?: Notes;
}

export type CustomerEditParams = Partial<Pick<CustomerCreateParams, "name" | "email" | "contact" | "gstin" | "notes">>;

// ---------------------------------------------------------------- plans

export type PlanPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

export interface PlanItem {
  id: string;
  active: boolean;
  name: string;
  description: string | null;
  amount: number;
  unit_amount: number;
  currency: string;
  type: string;
  created_at: number;
  updated_at: number;
  [key: string]: unknown;
}

export interface Plan {
  id: string;
  entity: "plan";
  interval: number;
  period: PlanPeriod;
  item: PlanItem;
  notes: Notes;
  created_at: number;
}

export interface PlanCreateParams {
  period: PlanPeriod;
  /** Bill every `interval` periods. For daily plans this must be at least 7. */
  interval: number;
  item: {
    name: string;
    amount: number;
    currency: string;
    description?: string;
  };
  notes?: Notes;
}

// ---------------------------------------------------------------- subscriptions

export type SubscriptionStatus =
  | "created"
  | "authenticated"
  | "active"
  | "pending"
  | "halted"
  | "cancelled"
  | "completed"
  | "expired"
  | "paused";

export interface Subscription {
  id: string;
  entity: "subscription";
  plan_id: string;
  customer_id: string | null;
  status: SubscriptionStatus;
  current_start: number | null;
  current_end: number | null;
  ended_at: number | null;
  quantity: number;
  notes: Notes;
  charge_at: number | null;
  start_at: number | null;
  end_at: number | null;
  auth_attempts: number;
  total_count: number;
  paid_count: number;
  remaining_count: number;
  customer_notify: boolean;
  created_at: number;
  expire_by: number | null;
  short_url: string | null;
  has_scheduled_changes: boolean;
  change_scheduled_at: number | null;
  offer_id?: string | null;
  source?: string;
  [key: string]: unknown;
}

export interface SubscriptionAddon {
  item: { name: string; amount: number; currency: string };
}

export interface SubscriptionCreateParams {
  plan_id: string;
  /** Number of billing cycles to charge. */
  total_count: number;
  quantity?: number;
  start_at?: number;
  expire_by?: number;
  customer_notify?: boolean | 0 | 1;
  addons?: SubscriptionAddon[];
  offer_id?: string;
  notes?: Notes;
  [key: string]: unknown;
}

export interface SubscriptionUpdateParams {
  plan_id?: string;
  offer_id?: string;
  quantity?: number;
  remaining_count?: number;
  start_at?: number;
  schedule_change_at?: "now" | "cycle_end";
  customer_notify?: boolean | 0 | 1;
}

export interface SubscriptionListParams extends ListParams {
  plan_id?: string;
}

// ---------------------------------------------------------------- payment links

export type PaymentLinkStatus = "created" | "partially_paid" | "expired" | "cancelled" | "paid";

export interface PaymentLinkCustomer {
  name?: string;
  email?: string;
  contact?: string;
}

export interface PaymentLink {
  id: string;
  amount: number;
  amount_paid: number;
  currency: string;
  accept_partial: boolean;
  first_min_partial_amount?: number;
  description: string | null;
  customer: PaymentLinkCustomer;
  notify: { sms: boolean; email: boolean; whatsapp?: boolean };
  reference_id: string;
  reminder_enable: boolean;
  short_url: string;
  status: PaymentLinkStatus;
  upi_link: boolean;
  callback_url: string;
  callback_method: string;
  expire_by: number;
  expired_at: number;
  cancelled_at: number;
  created_at: number;
  updated_at: number;
  payments: unknown[] | null;
  notes: Notes;
  [key: string]: unknown;
}

export interface PaymentLinkCreateParams {
  amount: number;
  currency?: string;
  accept_partial?: boolean;
  first_min_partial_amount?: number;
  description?: string;
  customer?: PaymentLinkCustomer;
  notify?: { sms?: boolean; email?: boolean };
  reminder_enable?: boolean;
  reference_id?: string;
  expire_by?: number;
  callback_url?: string;
  callback_method?: "get";
  upi_link?: boolean;
  notes?: Notes;
  [key: string]: unknown;
}

export interface PaymentLinkEditParams {
  reference_id?: string;
  expire_by?: number;
  reminder_enable?: boolean;
  accept_partial?: boolean;
  notes?: Notes;
}

export interface PaymentLinkListParams {
  payment_id?: string;
  reference_id?: string;
}

/** Note: Razorpay returns payment links under `payment_links`, not `items`. */
export interface PaymentLinkCollection {
  payment_links: PaymentLink[];
}

// ---------------------------------------------------------------- settlements

/** Settlement in a settlement.processed webhook. See https://razorpay.com/docs/webhooks/settlements/ */
export interface Settlement {
  id: string;
  entity: "settlement";
  amount: number;
  status: "processed";
  fees: number;
  tax: number;
  /** Unique transaction reference for matching the transfer to a bank statement. */
  utr: string;
  created_at: number;
}
