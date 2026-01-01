import mysql from 'mysql2/promise';

const connection = await mysql.createConnection(process.env.DATABASE_URL);

try {
  await connection.execute(
    "INSERT INTO accountCategories (code, name, type, description) VALUES ('5080', '交際費', 'expense', '取引先との接待、贈答品などの費用')"
  );
  console.log('✓ Added: 5080 - 交際費');
} catch (error) {
  console.log('✗ 交際費:', error.message);
}

try {
  await connection.execute(
    "INSERT INTO accountCategories (code, name, type, description) VALUES ('5090', '福利厚生費', 'expense', '従業員の福利厚生に関する費用')"
  );
  console.log('✓ Added: 5090 - 福利厚生費');
} catch (error) {
  console.log('✗ 福利厚生費:', error.message);
}

await connection.end();
process.exit(0);
