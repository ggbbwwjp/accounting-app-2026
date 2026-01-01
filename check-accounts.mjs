import { drizzle } from 'drizzle-orm/mysql2';
import { accountCategories } from './drizzle/schema.ts';

const db = drizzle(process.env.DATABASE_URL);

const accounts = await db.select().from(accountCategories);
console.log('Existing accounts:', accounts.length);
accounts.forEach(acc => {
  console.log(`${acc.code} - ${acc.name}`);
});
process.exit(0);
