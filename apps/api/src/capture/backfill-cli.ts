import { DEFAULT_DATABASE_URL } from "../constants/index.ts";
import { openDb } from "../db.ts";
import { createTransactionStore } from "../transactions.ts";
import { createVault } from "../vault.ts";
import { backfillTransactions } from "./backfill.ts";
import { createExtractor } from "./extract.ts";

// `bun run backfill`: fills in the payee and category of captured transactions that have none.
const env = Bun.env;
if (!env.DATA_ENCRYPTION_KEY) throw new Error("DATA_ENCRYPTION_KEY is not set.");
if (!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not set: reading messages needs it.");

const vault = createVault(env.DATA_ENCRYPTION_KEY);
const db = await openDb(env.DATABASE_URL ?? DEFAULT_DATABASE_URL);
const { checked, filled, failed } = await backfillTransactions(
  db,
  vault,
  createTransactionStore(db, vault),
  createExtractor(),
  (line) => console.log(line),
);
console.log(
  `${checked} missing a payee or category, ${filled} filled in` +
    (failed ? `, ${failed} messages couldn't be read` : "") +
    ".",
);
process.exit(0);
