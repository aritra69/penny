import { AGENT_MODEL } from "./agent.ts";

/** Reads bank SMS and payment-app notifications into transactions. */
export const CAPTURE_MODEL = AGENT_MODEL;
export const CAPTURE_PROMPT_CACHE_KEY = "penny-capture";

/** At or above this, a payment Penny read is saved; below it, it waits in the Review inbox. */
export const CAPTURE_CONFIDENCE_TO_SAVE = 0.8;

/**
 * Alerts about one payment (the bank's SMS and the UPI app's notification) arrive a little apart
 * and may carry slightly different times. Without a shared reference number they are treated as
 * one when the amount matches within this window.
 */
export const CAPTURE_DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

/** Longest message accepted, in characters. Bank SMS are a few hundred at most. */
export const MAX_CAPTURE_LENGTH = 2000;
/** Longest sender (SMS sender ID or Android package name). */
export const MAX_SENDER_LENGTH = 200;

export const CAPTURE_SOURCES = ["sms", "notification"] as const;
export const CAPTURE_FIELDS = ["source", "sender", "title", "text", "receivedAt"] as const;

/** What a message can be. Only `spent` and `received` become transactions. */
export const CAPTURE_KINDS = ["spent", "received", "offer", "balance", "request", "other"] as const;

/** What Penny did with a message. */
export const CAPTURE_OUTCOMES = ["saved", "review", "duplicate", "ignored"] as const;

/**
 * The categories Penny sorts payments into, by id. The ids are what's stored (encrypted) in
 * `transactions.category`; the first five match the onboarding budgets' category ids.
 */
export const TRANSACTION_CATEGORIES = [
  "food",
  "groceries",
  "travel",
  "shopping",
  "fuel",
  "bills",
  "transfers",
  "other",
] as const;

export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export const CATEGORY_NAMES: Record<TransactionCategory, string> = {
  food: "Food & dining",
  groceries: "Groceries",
  travel: "Travel",
  shopping: "Shopping",
  fuel: "Fuel",
  bills: "Bills",
  transfers: "Transfers",
  other: "Other",
};

export const TRANSACTION_STATUSES = ["confirmed", "needs_review"] as const;
export const TRANSACTION_SOURCES = ["manual", ...CAPTURE_SOURCES] as const;

/** Minor units per major unit for the currencies bank messages in India use. */
export const CURRENCY_DIGITS: Record<string, number> = { INR: 2, USD: 2, EUR: 2, GBP: 2, AED: 2 };

export const CAPTURE_SYSTEM_PROMPT = [
  "You read one SMS or app notification from an Indian bank, card or payment app and describe it.",
  "kind: 'spent' when money left the user's account or card (debit, UPI payment, card purchase,",
  "ATM withdrawal, autopay); 'received' when money came in (credit, refund, salary, UPI received);",
  "'offer' for promotions, cashback offers, loan or card offers and other marketing;",
  "'balance' for balance, statement or due-date reminders where no money moved;",
  "'request' for payment requests or collect requests the user hasn't paid; 'other' for anything else.",
  "amount: the transaction amount exactly as written, digits and an optional decimal point only",
  "(e.g. '1249.50'), never the available balance. null if there is none.",
  "currency: ISO 4217, INR unless the message says otherwise.",
  "counterparty: who was paid or who paid, as a person or business would be named; null if unknown.",
  "accountLast4: the last digits of the user's account or card if shown (XX1234 → '1234').",
  "reference: the UPI ref, UTR, RRN or transaction ID if shown, digits and letters only.",
  "date: the transaction date if the message states one, as YYYY-MM-DD; null if not stated.",
  "time: the transaction time if the message states one, as 24-hour HH:MM in the message's own",
  "time zone; null if no time is written. Never invent a time such as 00:00.",
  "category: for 'spent' or 'received', one of these ids, judged from the counterparty and the",
  "message; null for every other kind. 'food': restaurants, cafes, food delivery (Swiggy, Zomato);",
  "'groceries': supermarkets, kirana stores, quick commerce (Blinkit, Zepto, BigBasket);",
  "'travel': cabs, autos, metro, trains, buses, flights, hotels (Uber, Ola, IRCTC);",
  "'shopping': online and in-store retail, clothes, electronics (Amazon, Flipkart, Myntra);",
  "'fuel': petrol pumps and EV charging; 'bills': electricity, water, gas, phone and internet",
  "recharges, rent, insurance, EMIs, subscriptions and autopays; 'transfers': money to or from a",
  "person (named, or a personal UPI ID), between the user's own accounts, ATM withdrawals, credit",
  "card bill payments, salary and refunds; 'other': a known payee that fits none of these.",
  "category is null when the message doesn't say who was paid or what for (e.g. a bank debit alert",
  "with only an amount and a reference); another alert for the same payment will fill it in.",
  "confidence: 0 to 1, how sure you are of kind, amount and direction together.",
  "reason: one short sentence a person would understand, without repeating the whole message.",
].join(" ");
