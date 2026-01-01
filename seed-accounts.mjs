import { drizzle } from "drizzle-orm/mysql2";
import { accountCategories } from "./drizzle/schema.ts";

const db = drizzle(process.env.DATABASE_URL);

const defaultAccounts = [
  // 資産
  { code: "1010", name: "現金", type: "asset", subType: "流動資産", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "1020", name: "普通預金", type: "asset", subType: "流動資産", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "1030", name: "売掛金", type: "asset", subType: "流動資産", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "1040", name: "商品", type: "asset", subType: "流動資産", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "1510", name: "建物", type: "asset", subType: "固定資産", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "1520", name: "備品", type: "asset", subType: "固定資産", isDebitNormal: true, isSystem: true, userId: 1 },
  
  // 負債
  { code: "2010", name: "買掛金", type: "liability", subType: "流動負債", isDebitNormal: false, isSystem: true, userId: 1 },
  { code: "2020", name: "未払金", type: "liability", subType: "流動負債", isDebitNormal: false, isSystem: true, userId: 1 },
  { code: "2030", name: "借入金", type: "liability", subType: "固定負債", isDebitNormal: false, isSystem: true, userId: 1 },
  
  // 純資産
  { code: "3010", name: "資本金", type: "equity", subType: "資本", isDebitNormal: false, isSystem: true, userId: 1 },
  { code: "3020", name: "繰越利益剰余金", type: "equity", subType: "利益剰余金", isDebitNormal: false, isSystem: true, userId: 1 },
  
  // 収益
  { code: "4010", name: "売上高", type: "revenue", subType: "営業収益", isDebitNormal: false, isSystem: true, userId: 1 },
  { code: "4020", name: "受取利息", type: "revenue", subType: "営業外収益", isDebitNormal: false, isSystem: true, userId: 1 },
  
  // 費用
  { code: "5010", name: "仕入高", type: "expense", subType: "売上原価", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "5020", name: "給料手当", type: "expense", subType: "販売費及び一般管理費", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "5030", name: "旅費交通費", type: "expense", subType: "販売費及び一般管理費", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "5040", name: "通信費", type: "expense", subType: "販売費及び一般管理費", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "5050", name: "水道光熱費", type: "expense", subType: "販売費及び一般管理費", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "5060", name: "消耗品費", type: "expense", subType: "販売費及び一般管理費", isDebitNormal: true, isSystem: true, userId: 1 },
  { code: "5070", name: "支払利息", type: "expense", subType: "営業外費用", isDebitNormal: true, isSystem: true, userId: 1 },
];

console.log("Seeding default account categories...");

for (const account of defaultAccounts) {
  try {
    await db.insert(accountCategories).values(account);
    console.log(`✓ Added: ${account.code} - ${account.name}`);
  } catch (error) {
    console.log(`✗ Skipped: ${account.code} - ${account.name} (already exists)`);
  }
}

console.log("Seeding completed!");
process.exit(0);
