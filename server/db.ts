import { eq, and, gte, lte, desc, asc, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, accountCategories, InsertAccountCategory, receipts, InsertReceipt, journalEntries, InsertJournalEntry } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ========== Account Categories ==========

export async function createAccountCategory(category: InsertAccountCategory) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(accountCategories).values(category);
  return result;
}

export async function getAccountCategoriesByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(accountCategories).where(eq(accountCategories.userId, userId)).orderBy(asc(accountCategories.code));
}

export async function getAllAccountCategories() {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(accountCategories).orderBy(asc(accountCategories.code));
}

export async function updateAccountCategory(id: number, updates: Partial<InsertAccountCategory>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.update(accountCategories).set(updates).where(eq(accountCategories.id, id));
}

export async function deleteAccountCategory(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.delete(accountCategories).where(eq(accountCategories.id, id));
}

export async function getAccountCategoryById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(accountCategories).where(eq(accountCategories.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ========== Receipts ==========

export async function createReceipt(receipt: InsertReceipt) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(receipts).values(receipt);
  return result;
}

export async function getReceiptsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(receipts).where(eq(receipts.userId, userId)).orderBy(desc(receipts.createdAt));
}

export async function getReceiptById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(receipts).where(eq(receipts.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function findReceiptByHash(userId: number, imageHash: string) {
  const db = await getDb();
  if (!db) return undefined;
  
  const { and } = await import('drizzle-orm');
  
  const result = await db.select().from(receipts)
    .where(and(
      eq(receipts.userId, userId),
      eq(receipts.imageHash, imageHash)
    ))
    .limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateReceipt(id: number, updates: Partial<InsertReceipt>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Validate id is a valid number
  if (isNaN(id) || !isFinite(id)) {
    throw new Error(`Invalid receipt id: ${id}`);
  }
  
  // Filter out undefined values from updates
  const cleanUpdates = Object.fromEntries(
    Object.entries(updates).filter(([_, v]) => v !== undefined)
  );
  
  return await db.update(receipts).set(cleanUpdates).where(eq(receipts.id, id));
}

export async function deleteReceipt(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.delete(receipts).where(eq(receipts.id, id));
}

export async function getPendingReceiptsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(receipts)
    .where(and(eq(receipts.userId, userId), eq(receipts.status, "pending")))
    .orderBy(desc(receipts.createdAt));
}

export async function getPendingReceiptsCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  
  const result = await db.select({ count: sql<number>`count(*)` })
    .from(receipts)
    .where(and(eq(receipts.userId, userId), eq(receipts.status, "pending")));
  
  return result[0]?.count ?? 0;
}

// ========== Journal Entries ==========

export async function createJournalEntry(entry: InsertJournalEntry) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(journalEntries).values(entry);
  return result;
}

export async function getJournalEntriesByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(journalEntries).where(eq(journalEntries.userId, userId)).orderBy(desc(journalEntries.entryDate));
}

export async function getJournalEntryById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(journalEntries).where(eq(journalEntries.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function updateJournalEntry(id: number, updates: Partial<InsertJournalEntry>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.update(journalEntries).set(updates).where(eq(journalEntries.id, id));
}

export async function deleteJournalEntry(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return await db.delete(journalEntries).where(eq(journalEntries.id, id));
}

export async function getJournalEntriesByDateRange(userId: number, startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(journalEntries)
    .where(and(
      eq(journalEntries.userId, userId),
      gte(journalEntries.entryDate, startDate),
      lte(journalEntries.entryDate, endDate)
    ))
    .orderBy(desc(journalEntries.entryDate));
}

export async function getJournalEntriesByFiscalYear(userId: number, fiscalYear: number) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(journalEntries)
    .where(and(
      eq(journalEntries.userId, userId),
      eq(journalEntries.fiscalYear, fiscalYear)
    ))
    .orderBy(desc(journalEntries.entryDate));
}

export async function getRecentJournalEntries(userId: number, limit: number = 10) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(journalEntries)
    .where(eq(journalEntries.userId, userId))
    .orderBy(desc(journalEntries.entryDate))
    .limit(limit);
}
