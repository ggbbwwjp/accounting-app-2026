import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, FileText, Loader2, Calendar } from "lucide-react";
import { format } from "date-fns";

export default function JournalList() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedYear, setSelectedYear] = useState<string>(new Date().getFullYear().toString());

  const { data: entries, isLoading } = trpc.journalEntries.list.useQuery();
  const { data: accounts } = trpc.accountCategories.listAll.useQuery();

  // 勘定科目IDから名前を取得
  const getAccountName = (accountId: number) => {
    const account = accounts?.find((a) => a.id === accountId);
    return account ? `${account.code} - ${account.name}` : "不明";
  };

  // フィルタリング
  const filteredEntries = entries?.filter((entry) => {
    const matchesSearch =
      entry.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.vendor?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesYear = selectedYear === "all" || entry.fiscalYear.toString() === selectedYear;

    return matchesSearch && matchesYear;
  });

  // 会計年度の選択肢を生成
  const fiscalYears = Array.from(
    new Set(entries?.map((e) => e.fiscalYear) || [])
  ).sort((a, b) => b - a);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">仕訳一覧</h1>
        <p className="text-muted-foreground mt-2">
          登録済みの仕訳を検索・確認できます
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">検索・フィルター</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="search">キーワード検索</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="摘要、取引先で検索..."
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="year">会計年度</Label>
              <select
                id="year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-input bg-background"
              >
                <option value="all">すべて</option>
                {fiscalYears.map((year) => (
                  <option key={year} value={year.toString()}>
                    {year}年度
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card>
        <CardHeader>
          <CardTitle>仕訳一覧</CardTitle>
          <CardDescription>
            {filteredEntries?.length || 0}件の仕訳が見つかりました
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!filteredEntries || filteredEntries.length === 0 ? (
            <div className="text-center py-12 space-y-4">
              <FileText className="h-16 w-16 mx-auto text-muted-foreground" />
              <div>
                <p className="text-lg font-medium">仕訳が見つかりません</p>
                <p className="text-sm text-muted-foreground mt-1">
                  検索条件を変更するか、新しい仕訳を登録してください
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>日付</TableHead>
                    <TableHead>摘要</TableHead>
                    <TableHead>借方科目</TableHead>
                    <TableHead className="text-right">借方金額</TableHead>
                    <TableHead>貸方科目</TableHead>
                    <TableHead className="text-right">貸方金額</TableHead>
                    <TableHead>取引先</TableHead>
                    <TableHead>種別</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEntries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {format(new Date(entry.entryDate), "yyyy/MM/dd")}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="truncate" title={entry.description}>
                          {entry.description}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {getAccountName(entry.debitAccountId)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ¥{parseFloat(entry.debitAmount).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-sm">
                        {getAccountName(entry.creditAccountId)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ¥{parseFloat(entry.creditAmount).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {entry.vendor || "-"}
                      </TableCell>
                      <TableCell>
                        {entry.isAutoGenerated ? (
                          <Badge variant="secondary" className="bg-accent/20 text-accent-foreground">
                            自動
                          </Badge>
                        ) : (
                          <Badge variant="outline">手動</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary */}
      {filteredEntries && filteredEntries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">集計</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">総仕訳数</p>
                <p className="text-2xl font-bold">{filteredEntries.length}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">借方合計</p>
                <p className="text-2xl font-bold">
                  ¥{filteredEntries
                    .reduce((sum, e) => sum + parseFloat(e.debitAmount), 0)
                    .toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">貸方合計</p>
                <p className="text-2xl font-bold">
                  ¥{filteredEntries
                    .reduce((sum, e) => sum + parseFloat(e.creditAmount), 0)
                    .toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
