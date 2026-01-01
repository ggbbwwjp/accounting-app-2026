import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import { storagePut } from "./storage";
import { invokeLLM } from "./_core/llm";
import { nanoid } from "nanoid";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // ========== Account Categories Router ==========
  accountCategories: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return await db.getAccountCategoriesByUser(ctx.user.id);
    }),

    listAll: protectedProcedure.query(async () => {
      return await db.getAllAccountCategories();
    }),

    create: protectedProcedure
      .input(z.object({
        code: z.string(),
        name: z.string(),
        type: z.enum(["asset", "liability", "equity", "revenue", "expense"]),
        subType: z.string().optional(),
        isDebitNormal: z.boolean().default(true),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.createAccountCategory({
          ...input,
          userId: ctx.user.id,
          isSystem: false,
        });
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        code: z.string().optional(),
        name: z.string().optional(),
        type: z.enum(["asset", "liability", "equity", "revenue", "expense"]).optional(),
        subType: z.string().optional(),
        isDebitNormal: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...updates } = input;
        await db.updateAccountCategory(id, updates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteAccountCategory(input.id);
        return { success: true };
      }),
  }),

  // ========== Receipts Router ==========
  receipts: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return await db.getReceiptsByUser(ctx.user.id);
    }),

    listPending: protectedProcedure.query(async ({ ctx }) => {
      return await db.getPendingReceiptsByUser(ctx.user.id);
    }),

    pendingCount: protectedProcedure.query(async ({ ctx }) => {
      return await db.getPendingReceiptsCount(ctx.user.id);
    }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await db.getReceiptById(input.id);
      }),

    upload: protectedProcedure
      .input(z.object({
        fileName: z.string(),
        fileData: z.string(), // base64 encoded
        mimeType: z.string(),
      }))
      .mutation(async ({ ctx, input }) => {
        // Upload to S3
        const fileBuffer = Buffer.from(input.fileData, 'base64');
        
        // Calculate image hash for duplicate detection
        const crypto = await import('crypto');
        const imageHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
        
        // Check for duplicates
        const existingReceipt = await db.findReceiptByHash(ctx.user.id, imageHash);
        if (existingReceipt) {
          console.log("[Receipt] Duplicate detected:", imageHash);
          return {
            success: false,
            receiptId: existingReceipt.id,
            isDuplicate: true,
            duplicateReceipt: existingReceipt,
            error: "この領収書はすでにアップロードされています"
          };
        }
        
        const fileKey = `receipts/${ctx.user.id}/${nanoid()}-${input.fileName}`;
        const { url } = await storagePut(fileKey, fileBuffer, input.mimeType);

        // Create receipt record
        const result = await db.createReceipt({
          userId: ctx.user.id,
          imageUrl: url,
          imageKey: fileKey,
          fileName: input.fileName,
          imageHash: imageHash,
          status: "pending",
        });

        // Drizzle returns [ResultSetHeader, undefined]
        const resultHeader = Array.isArray(result) ? result[0] : result;
        const insertIdValue = resultHeader?.insertId;
        
        console.log("[Receipt] Insert result:", result);
        console.log("[Receipt] Insert ID:", insertIdValue);
        
        if (!insertIdValue) {
          throw new Error("Failed to create receipt record");
        }
        const receiptId = Number(insertIdValue);

        // Perform OCR using LLM Vision
        try {
          console.log("[OCR] Starting OCR for receipt:", receiptId, "Image URL:", url);
          
          const ocrResult = await invokeLLM({
            messages: [
              {
                role: "system",
                content: "あなたは日本語の領収書・レシートを正確に読み取る専門家です。画像から以下の情報を抽出してください：\n1. 日付: 領収書に記載されている日付（年月日）\n2. 金額: 合計金額（税込）の数値\n3. 取引先: 店舗名・会社名\n4. 摘要: 購入した商品やサービスの内容\n\n画像が不鮮明な場合や情報が読み取れない場合は、読み取れる範囲で可能な限り情報を抽出してください。"
              },
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "この領収書画像から情報を抽出してください。日付はYYYY-MM-DD形式、金額は数値のみで返してください。"
                  },
                  {
                    type: "image_url",
                    image_url: {
                      url: url,
                      detail: "high"
                    }
                  }
                ]
              }
            ],
            response_format: {
              type: "json_schema",
              json_schema: {
                name: "receipt_ocr",
                strict: true,
                schema: {
                  type: "object",
                  properties: {
                    date: { type: "string", description: "領収書の日付 (YYYY-MM-DD)" },
                    amount: { type: "number", description: "金額" },
                    vendor: { type: "string", description: "取引先名" },
                    description: { type: "string", description: "摘要・商品名" },
                  },
                  required: ["date", "amount", "vendor", "description"],
                  additionalProperties: false,
                },
              },
            },
          });

          console.log("[OCR] Raw result:", JSON.stringify(ocrResult, null, 2));
          
          const messageContent = ocrResult.choices[0]?.message?.content;
          console.log("[OCR] Message content:", messageContent);
          
          const contentText = typeof messageContent === 'string' ? messageContent : JSON.stringify(messageContent);
          const ocrData = JSON.parse(contentText || "{}");
          
          console.log("[OCR] Parsed data:", ocrData);

          // Validate OCR data
          if (!ocrData.date || !ocrData.amount || !ocrData.vendor || !ocrData.description) {
            console.error("[OCR] Incomplete data:", {
              hasDate: !!ocrData.date,
              hasAmount: !!ocrData.amount,
              hasVendor: !!ocrData.vendor,
              hasDescription: !!ocrData.description,
              data: ocrData
            });
            throw new Error("OCR data is incomplete");
          }
          
          console.log("[OCR] Validation passed, updating receipt...");

          // Suggest account categories based on description
          let suggestedDebitAccountId: number | undefined;
          let suggestedCreditAccountId: number | undefined;

          try {
            const accounts = await db.getAllAccountCategories();
            const accountList = accounts.map(a => `ID:${a.id} - ${a.code} ${a.name} (${a.type})`);
            
            console.log("[OCR] Suggesting accounts for:", ocrData.description);
            
            const suggestionResult = await invokeLLM({
              messages: [
                {
                  role: "system",
                  content: `あなたは日本の会計の専門家です。領収書の摘要から適切な勘定科目を推測してください。\n\n利用可能な勘定科目:\n${accountList.join('\n')}\n\n一般的な仕訳ルール:\n- 経費支払い: 借方=費用科目、貸方=現金または普通預金\n- 商品購入: 借方=仕入高または商品、貸方=現金または買掛金\n- 売上: 借方=現金または売掛金、貸方=売上高\n- 備品購入: 借方=備品、貸方=現金`
                },
                {
                  role: "user",
                  content: `以下の領収書情報から適切な勘定科目を推測してください：\n取引先: ${ocrData.vendor}\n摘要: ${ocrData.description}\n金額: ${ocrData.amount}円`
                }
              ],
              response_format: {
                type: "json_schema",
                json_schema: {
                  name: "account_suggestion",
                  strict: true,
                  schema: {
                    type: "object",
                    properties: {
                      debitAccountId: { type: "number", description: "借方勘定科目ID" },
                      creditAccountId: { type: "number", description: "貸方勘定科目ID" },
                      reasoning: { type: "string", description: "推測の理由" },
                    },
                    required: ["debitAccountId", "creditAccountId", "reasoning"],
                    additionalProperties: false,
                  },
                },
              },
            });

            const suggestionContent = suggestionResult.choices[0]?.message?.content;
            const suggestionText = typeof suggestionContent === 'string' ? suggestionContent : JSON.stringify(suggestionContent);
            const suggestion = JSON.parse(suggestionText || "{}");
            
            console.log("[OCR] Account suggestion:", suggestion);
            
            if (suggestion.debitAccountId && suggestion.creditAccountId) {
              suggestedDebitAccountId = suggestion.debitAccountId;
              suggestedCreditAccountId = suggestion.creditAccountId;
            }
          } catch (error) {
            console.error("[OCR] Account suggestion failed:", error);
            // Continue without suggestions
          }

          // Update receipt with OCR data and suggestions
          await db.updateReceipt(receiptId, {
            ocrDate: new Date(ocrData.date),
            ocrAmount: ocrData.amount.toString(),
            ocrVendor: ocrData.vendor,
            ocrDescription: ocrData.description,
            ocrRawData: JSON.stringify(ocrData),
            suggestedDebitAccountId,
            suggestedCreditAccountId,
          });

          return { 
            success: true, 
            receiptId,
            ocrData 
          };
        } catch (error) {
          console.error("[OCR] Failed with error:", error);
          console.error("[OCR] Error stack:", error instanceof Error ? error.stack : 'No stack trace');
          
          // Still return success but with null OCR data
          return { 
            success: true, 
            receiptId,
            ocrData: null,
            error: error instanceof Error ? error.message : "OCR処理に失敗しました" 
          };
        }
      }),

    updateStatus: protectedProcedure
      .input(z.object({
        id: z.number(),
        status: z.enum(["pending", "confirmed", "rejected"]),
        journalEntryId: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        await db.updateReceipt(input.id, {
          status: input.status,
          journalEntryId: input.journalEntryId,
        });
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteReceipt(input.id);
        return { success: true };
      }),
  }),

  // ========== Journal Entries Router ==========
  journalEntries: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return await db.getJournalEntriesByUser(ctx.user.id);
    }),

    recent: protectedProcedure
      .input(z.object({ limit: z.number().default(10) }))
      .query(async ({ ctx, input }) => {
        return await db.getRecentJournalEntries(ctx.user.id, input.limit);
      }),

    getById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return await db.getJournalEntryById(input.id);
      }),

    getByDateRange: protectedProcedure
      .input(z.object({
        startDate: z.date(),
        endDate: z.date(),
      }))
      .query(async ({ ctx, input }) => {
        return await db.getJournalEntriesByDateRange(ctx.user.id, input.startDate, input.endDate);
      }),

    getByFiscalYear: protectedProcedure
      .input(z.object({ fiscalYear: z.number() }))
      .query(async ({ ctx, input }) => {
        return await db.getJournalEntriesByFiscalYear(ctx.user.id, input.fiscalYear);
      }),

    create: protectedProcedure
      .input(z.object({
        entryDate: z.date(),
        description: z.string(),
        debitAccountId: z.number(),
        debitAmount: z.number(),
        creditAccountId: z.number(),
        creditAmount: z.number(),
        vendor: z.string().optional(),
        fiscalYear: z.number(),
        receiptId: z.number().optional(),
        isAutoGenerated: z.boolean().default(false),
      }))
      .mutation(async ({ ctx, input }) => {
        await db.createJournalEntry({
          ...input,
          userId: ctx.user.id,
          debitAmount: input.debitAmount.toString(),
          creditAmount: input.creditAmount.toString(),
        });
        return { success: true };
      }),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        entryDate: z.date().optional(),
        description: z.string().optional(),
        debitAccountId: z.number().optional(),
        debitAmount: z.number().optional(),
        creditAccountId: z.number().optional(),
        creditAmount: z.number().optional(),
        vendor: z.string().optional(),
        fiscalYear: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, debitAmount, creditAmount, ...rest } = input;
        const updates: any = { ...rest };
        if (debitAmount !== undefined) updates.debitAmount = debitAmount.toString();
        if (creditAmount !== undefined) updates.creditAmount = creditAmount.toString();
        
        await db.updateJournalEntry(id, updates);
        return { success: true };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await db.deleteJournalEntry(input.id);
        return { success: true };
      }),

    // 自動仕訳生成（領収書データから）
    generateFromReceipt: protectedProcedure
      .input(z.object({
        receiptId: z.number(),
        debitAccountId: z.number(),
        creditAccountId: z.number(),
        fiscalYear: z.number(),
      }))
      .mutation(async ({ ctx, input }) => {
        const receipt = await db.getReceiptById(input.receiptId);
        if (!receipt) {
          throw new Error("Receipt not found");
        }

        const amount = parseFloat(receipt.ocrAmount || "0");

        const result = await db.createJournalEntry({
          userId: ctx.user.id,
          entryDate: receipt.ocrDate || new Date(),
          description: receipt.ocrDescription || "領収書からの自動仕訳",
          debitAccountId: input.debitAccountId,
          debitAmount: amount.toString(),
          creditAccountId: input.creditAccountId,
          creditAmount: amount.toString(),
          vendor: receipt.ocrVendor || undefined,
          fiscalYear: input.fiscalYear,
          receiptId: input.receiptId,
          isAutoGenerated: true,
        });

        // Drizzle returns [ResultSetHeader, undefined]
        const resultHeader = Array.isArray(result) ? result[0] : result;
        const insertId = resultHeader?.insertId;
        const journalEntryId = insertId ? Number(insertId) : undefined;
        
        console.log("[JournalEntry] Insert result:", result);
        console.log("[JournalEntry] Insert ID:", insertId);

        // Update receipt status
        await db.updateReceipt(input.receiptId, {
          status: "confirmed",
          journalEntryId: journalEntryId,
        });

        return { success: true, journalEntryId };
      }),
  }),

  // ========== Dashboard Router ==========
  dashboard: router({
    stats: protectedProcedure.query(async ({ ctx }) => {
      const pendingCount = await db.getPendingReceiptsCount(ctx.user.id);
      const recentEntries = await db.getRecentJournalEntries(ctx.user.id, 5);
      
      return {
        pendingReceiptsCount: pendingCount,
        recentEntries,
      };
    }),

    monthlyStats: protectedProcedure
      .input(z.object({
        year: z.number(),
        month: z.number(),
      }))
      .query(async ({ ctx, input }) => {
        const startDate = new Date(input.year, input.month - 1, 1);
        const endDate = new Date(input.year, input.month, 0, 23, 59, 59);
        
        const entries = await db.getJournalEntriesByDateRange(ctx.user.id, startDate, endDate);
        
        let totalRevenue = 0;
        let totalExpense = 0;

        for (const entry of entries) {
          const debitAccount = await db.getAccountCategoryById(entry.debitAccountId);
          const creditAccount = await db.getAccountCategoryById(entry.creditAccountId);
          
          const amount = parseFloat(entry.debitAmount);

          if (debitAccount?.type === "revenue") {
            totalRevenue += amount;
          } else if (debitAccount?.type === "expense") {
            totalExpense += amount;
          }

          if (creditAccount?.type === "revenue") {
            totalRevenue += amount;
          } else if (creditAccount?.type === "expense") {
            totalExpense += amount;
          }
        }

        return {
          totalRevenue,
          totalExpense,
          netIncome: totalRevenue - totalExpense,
          entryCount: entries.length,
        };
      }),
  }),
});

export type AppRouter = typeof appRouter;
