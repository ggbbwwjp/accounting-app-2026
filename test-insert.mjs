import { drizzle } from "drizzle-orm/mysql2";
import { receipts } from "./drizzle/schema.ts";

const db = drizzle(process.env.DATABASE_URL);

// Test insert
const result = await db.insert(receipts).values({
  userId: 1,
  imageUrl: "test",
  imageKey: "test",
  fileName: "test.jpg",
  status: "pending"
});

console.log("Insert result:", result);
console.log("Result keys:", Object.keys(result));
console.log("Result[0]:", result[0]);

process.exit(0);
