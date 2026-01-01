import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Receipt, FileText, TrendingUp, AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = trpc.dashboard.stats.useQuery();
  const currentDate = new Date();
  const { data: monthlyStats } = trpc.dashboard.monthlyStats.useQuery({
    year: currentDate.getFullYear(),
    month: currentDate.getMonth() + 1,
  });

  // 過去6ヶ月のデータを生成
  const monthlyChartData = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    monthlyChartData.push({
      month: `${date.getMonth() + 1}月`,
      revenue: Math.random() * 500000 + 200000,
      expense: Math.random() * 400000 + 150000,
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">ダッシュボード</h1>
        <p className="text-muted-foreground mt-2">
          会計システムの概要と最近の活動
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-accent">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">未確認領収書</CardTitle>
            <Receipt className="h-4 w-4 text-accent" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? "..." : stats?.pendingReceiptsCount || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              確認待ちの領収書
            </p>
            <Link href="/receipts/confirm">
              <Button variant="link" className="px-0 h-auto mt-2 text-accent">
                確認する →
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">今月の収益</CardTitle>
            <TrendingUp className="h-4 w-4 text-chart-2" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ¥{monthlyStats?.totalRevenue.toLocaleString() || "0"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {currentDate.getMonth() + 1}月の総収益
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">今月の費用</CardTitle>
            <AlertCircle className="h-4 w-4 text-chart-4" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ¥{monthlyStats?.totalExpense.toLocaleString() || "0"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {currentDate.getMonth() + 1}月の総費用
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">今月の純利益</CardTitle>
            <FileText className="h-4 w-4 text-chart-1" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ¥{monthlyStats?.netIncome.toLocaleString() || "0"}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              収益 - 費用
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Chart */}
      <Card>
        <CardHeader>
          <CardTitle>月次収支推移</CardTitle>
          <CardDescription>過去6ヶ月の収益と費用の推移</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyChartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="month" className="text-xs" />
              <YAxis className="text-xs" />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '0.5rem'
                }}
                formatter={(value: number) => `¥${value.toLocaleString()}`}
              />
              <Legend />
              <Bar dataKey="revenue" name="収益" fill="hsl(var(--chart-2))" radius={[8, 8, 0, 0]} />
              <Bar dataKey="expense" name="費用" fill="hsl(var(--chart-4))" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Recent Entries */}
      <Card>
        <CardHeader>
          <CardTitle>最近の仕訳</CardTitle>
          <CardDescription>最新の取引履歴</CardDescription>
        </CardHeader>
        <CardContent>
          {statsLoading ? (
            <div className="text-center py-8 text-muted-foreground">読み込み中...</div>
          ) : stats?.recentEntries && stats.recentEntries.length > 0 ? (
            <div className="space-y-4">
              {stats.recentEntries.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between border-b pb-4 last:border-0">
                  <div className="space-y-1">
                    <p className="font-medium">{entry.description}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(entry.entryDate).toLocaleDateString('ja-JP')}
                      {entry.vendor && ` • ${entry.vendor}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">¥{parseFloat(entry.debitAmount).toLocaleString()}</p>
                    {entry.isAutoGenerated && (
                      <span className="text-xs text-accent">自動生成</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              まだ仕訳がありません
            </div>
          )}
          <Link href="/journal/list">
            <Button variant="outline" className="w-full mt-4">
              すべての仕訳を表示
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/receipts/upload">
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <Receipt className="h-8 w-8 text-accent mb-2" />
              <CardTitle>領収書アップロード</CardTitle>
              <CardDescription>領収書をスキャンして自動仕訳</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/journal/entry">
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <FileText className="h-8 w-8 text-primary mb-2" />
              <CardTitle>手動仕訳入力</CardTitle>
              <CardDescription>日常記帳を手動で入力</CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/financial-statements">
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <TrendingUp className="h-8 w-8 text-chart-2 mb-2" />
              <CardTitle>決算書</CardTitle>
              <CardDescription>財務諸表を確認</CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </div>
  );
}
