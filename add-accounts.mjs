import { drizzle } from 'drizzle-orm/mysql2';
import { accountCategories } from './drizzle/schema.ts';

const db = drizzle(process.env.DATABASE_URL);

const newAccounts = [
  { code: '5080', name: '交際費', type: 'expense', description: '取引先との接待、贈答品などの費用' },
  { code: '5090', name: '福利厚生費', type: 'expense', description: '従業員の福利厚生に関する費用' },
];

console.log('Adding new account categories...');

for (const account of newAccounts) {
  try {
    await db.insert(accountCategories).values(account);
    console.log(`✓ Added: ${account.code} - ${account.name}`);
  } catch (error) {
    console.log(`✗ Skipped: ${account.code} - ${account.name} (already exists or error)`);
  }
}

console.log('Addition completed!');
process.exit(0);
