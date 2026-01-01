import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, TrendingUp, TrendingDown } from "lucide-react";

export default function FinancialStatements() {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<string>(currentYear.toString());

  const { data: entries, isLoading } = trpc.journalEntries.getByFiscalYear.useQuery({
    fiscalYear: parseInt(selectedYear),
  });
  const { data: accounts } = trpc.accountCategories.listAll.useQuery();

  // 勘定科目ごとの残高を計算
  const calculateBalances = () => {
    if (!entries || !accounts) return {};

    const balances: Record<number, number> = {};

    entries.forEach((entry) => {
      const debitAccount = accounts.find((a) => a.id === entry.debitAccountId);
      const creditAccount = accounts.find((a) => a.id === entry.creditAccountId);
      const amount = parseFloat(entry.debitAmount);

      // 借方
      if (debitAccount) {
        if (!balances[debitAccount.id]) balances[debitAccount.id] = 0;
        balances[debitAccount.id] += debitAccount.isDebitNormal ? amount : -amount;
      }

      // 貸方
      if (creditAccount) {
        if (!balances[creditAccount.id]) balances[creditAccount.id] = 0;
        balances[creditAccount.id] += creditAccount.isDebitNormal ? -amount : amount;
      }
    });

    return balances;
  };

  const balances = calculateBalances();

  // 貸借対照表データ
  const balanceSheetData = () => {
    if (!accounts) return { assets: [], liabilities: [], equity: [] };

    const assets = accounts
      .filter((a) => a.type === "asset")
      .map((a) => ({ ...a, balance: balances[a.id] || 0 }))
      .filter((a) => a.balance !== 0);

    const liabilities = accounts
      .filter((a) => a.type === "liability")
      .map((a) => ({ ...a, balance: balances[a.id] || 0 }))
      .filter((a) => a.balance !== 0);

    const equity = accounts
      .filter((a) => a.type === "equity")
      .map((a) => ({ ...a, balance: balances[a.id] || 0 }))
      .filter((a) => a.balance !== 0);

    return { assets, liabilities, equity };
  };

  // 損益計算書データ
  const incomeStatementData = () => {
    if (!accounts) return { revenue: [], expense: [] };

    const revenue = accounts
      .filter((a) => a.type === "revenue")
      .map((a) => ({ ...a, balance: balances[a.id] || 0 }))
      .filter((a) => a.balance !== 0);

    const expense = accounts
      .filter((a) => a.type === "expense")
      .map((a) => ({ ...a, balance: balances[a.id] || 0 }))
      .filter((a) => a.balance !== 0);

    return { revenue, expense };
  };

  const { assets, liabilities, equity } = balanceSheetData();
  const { revenue, expense } = incomeStatementData();

  const totalAssets = assets.reduce((sum, a) => sum + a.balance, 0);
  const totalLiabilities = liabilities.reduce((sum, l) => sum + l.balance, 0);
  const totalEquity = equity.reduce((sum, e) => sum + e.balance, 0);
  const totalRevenue = revenue.reduce((sum, r) => sum + r.balance, 0);
  const totalExpense = expense.reduce((sum, e) => sum + e.balance, 0);
  const netIncome = totalRevenue - totalExpense;

  // 会計年度の選択肢
  const fiscalYears = [currentYear, currentYear - 1, currentYear - 2];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">財務諸表</h1>
          <p className="text-muted-foreground mt-2">
            貸借対照表と損益計算書を確認できます
          </p>
        </div>

        <div className="w-48">
          <Label htmlFor="year">会計年度</Label>
          <select
            id="year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="w-full h-10 px-3 rounded-md border border-input bg-background mt-1"
          >
            {fiscalYears.map((year) => (
              <option key={year} value={year.toString()}>
                {year}年度
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">総資産</CardTitle>
            <TrendingUp className="h-4 w-4 text-chart-1" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ¥{totalAssets.toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">総収益</CardTitle>
            <TrendingUp className="h-4 w-4 text-chart-2" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ¥{totalRevenue.toLocaleString()}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">純利益</CardTitle>
            {netIncome >= 0 ? (
              <TrendingUp className="h-4 w-4 text-chart-2" />
            ) : (
              <TrendingDown className="h-4 w-4 text-destructive" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${netIncome >= 0 ? "text-chart-2" : "text-destructive"}`}>
              ¥{netIncome.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Financial Statements Tabs */}
      <Tabs defaultValue="balance-sheet" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="balance-sheet">貸借対照表</TabsTrigger>
          <TabsTrigger value="income-statement">損益計算書</TabsTrigger>
        </TabsList>

        {/* Balance Sheet */}
        <TabsContent value="balance-sheet" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Assets */}
            <Card>
              <CardHeader>
                <CardTitle>資産の部</CardTitle>
                <CardDescription>Assets</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>勘定科目</TableHead>
                      <TableHead className="text-right">金額</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assets.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{account.name}</p>
                            {account.subType && (
                              <p className="text-xs text-muted-foreground">{account.subType}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ¥{account.balance.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell>資産合計</TableCell>
                      <TableCell className="text-right">
                        ¥{totalAssets.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Liabilities & Equity */}
            <Card>
              <CardHeader>
                <CardTitle>負債・純資産の部</CardTitle>
                <CardDescription>Liabilities & Equity</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>勘定科目</TableHead>
                      <TableHead className="text-right">金額</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {liabilities.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{account.name}</p>
                            {account.subType && (
                              <p className="text-xs text-muted-foreground">{account.subType}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ¥{account.balance.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/30">
                      <TableCell className="font-semibold">負債合計</TableCell>
                      <TableCell className="text-right font-semibold">
                        ¥{totalLiabilities.toLocaleString()}
                      </TableCell>
                    </TableRow>
                    {equity.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{account.name}</p>
                            {account.subType && (
                              <p className="text-xs text-muted-foreground">{account.subType}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ¥{account.balance.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="bg-muted/30">
                      <TableCell className="font-semibold">純資産合計</TableCell>
                      <TableCell className="text-right font-semibold">
                        ¥{totalEquity.toLocaleString()}
                      </TableCell>
                    </TableRow>
                    <TableRow className="bg-muted/50 font-bold">
                      <TableCell>負債・純資産合計</TableCell>
                      <TableCell className="text-right">
                        ¥{(totalLiabilities + totalEquity).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Income Statement */}
        <TabsContent value="income-statement">
          <Card>
            <CardHeader>
              <CardTitle>損益計算書</CardTitle>
              <CardDescription>Income Statement - {selectedYear}年度</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>勘定科目</TableHead>
                    <TableHead className="text-right">金額</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/* Revenue */}
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={2} className="font-semibold">
                      収益の部
                    </TableCell>
                  </TableRow>
                  {revenue.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="pl-8">
                        <div>
                          <p className="font-medium">{account.name}</p>
                          {account.subType && (
                            <p className="text-xs text-muted-foreground">{account.subType}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ¥{account.balance.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/20">
                    <TableCell className="font-semibold">収益合計</TableCell>
                    <TableCell className="text-right font-semibold">
                      ¥{totalRevenue.toLocaleString()}
                    </TableCell>
                  </TableRow>

                  {/* Expense */}
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={2} className="font-semibold">
                      費用の部
                    </TableCell>
                  </TableRow>
                  {expense.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="pl-8">
                        <div>
                          <p className="font-medium">{account.name}</p>
                          {account.subType && (
                            <p className="text-xs text-muted-foreground">{account.subType}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ¥{account.balance.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/20">
                    <TableCell className="font-semibold">費用合計</TableCell>
                    <TableCell className="text-right font-semibold">
                      ¥{totalExpense.toLocaleString()}
                    </TableCell>
                  </TableRow>

                  {/* Net Income */}
                  <TableRow className="bg-muted/50 font-bold">
                    <TableCell>当期純利益</TableCell>
                    <TableCell className={`text-right ${netIncome >= 0 ? "text-chart-2" : "text-destructive"}`}>
                      ¥{netIncome.toLocaleString()}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
