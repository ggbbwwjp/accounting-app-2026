import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";

export default function AccountCategories() {
  const utils = trpc.useUtils();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<any>(null);

  // Form state
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"asset" | "liability" | "equity" | "revenue" | "expense">("asset");
  const [subType, setSubType] = useState("");
  const [isDebitNormal, setIsDebitNormal] = useState(true);

  const { data: accounts, isLoading } = trpc.accountCategories.listAll.useQuery();

  const createMutation = trpc.accountCategories.create.useMutation({
    onSuccess: () => {
      toast.success("勘定科目を追加しました");
      utils.accountCategories.listAll.invalidate();
      resetForm();
      setDialogOpen(false);
    },
    onError: (error) => {
      toast.error("追加に失敗しました", {
        description: error.message,
      });
    },
  });

  const updateMutation = trpc.accountCategories.update.useMutation({
    onSuccess: () => {
      toast.success("勘定科目を更新しました");
      utils.accountCategories.listAll.invalidate();
      resetForm();
      setDialogOpen(false);
    },
    onError: (error) => {
      toast.error("更新に失敗しました", {
        description: error.message,
      });
    },
  });

  const deleteMutation = trpc.accountCategories.delete.useMutation({
    onSuccess: () => {
      toast.success("勘定科目を削除しました");
      utils.accountCategories.listAll.invalidate();
    },
    onError: (error) => {
      toast.error("削除に失敗しました", {
        description: error.message,
      });
    },
  });

  const resetForm = () => {
    setCode("");
    setName("");
    setType("asset");
    setSubType("");
    setIsDebitNormal(true);
    setEditingAccount(null);
  };

  const handleEdit = (account: any) => {
    setEditingAccount(account);
    setCode(account.code);
    setName(account.name);
    setType(account.type);
    setSubType(account.subType || "");
    setIsDebitNormal(account.isDebitNormal);
    setDialogOpen(true);
  };

  const handleDelete = (id: number, isSystem: boolean) => {
    if (isSystem) {
      toast.error("システム標準科目は削除できません");
      return;
    }

    if (confirm("この勘定科目を削除しますか？")) {
      deleteMutation.mutate({ id });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!code || !name) {
      toast.error("必須項目を入力してください");
      return;
    }

    if (editingAccount) {
      updateMutation.mutate({
        id: editingAccount.id,
        code,
        name,
        type,
        subType: subType || undefined,
        isDebitNormal,
      });
    } else {
      createMutation.mutate({
        code,
        name,
        type,
        subType: subType || undefined,
        isDebitNormal,
      });
    }
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      asset: "資産",
      liability: "負債",
      equity: "純資産",
      revenue: "収益",
      expense: "費用",
    };
    return labels[type] || type;
  };

  const getTypeBadgeVariant = (type: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      asset: "default",
      liability: "secondary",
      equity: "outline",
      revenue: "default",
      expense: "destructive",
    };
    return variants[type] || "default";
  };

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
          <h1 className="text-3xl font-bold tracking-tight">勘定科目マスタ</h1>
          <p className="text-muted-foreground mt-2">
            勘定科目の管理と編集
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              新規追加
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingAccount ? "勘定科目を編集" : "新しい勘定科目を追加"}
              </DialogTitle>
              <DialogDescription>
                勘定科目の情報を入力してください
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">科目コード *</Label>
                <Input
                  id="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="例: 1010"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">科目名 *</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例: 現金"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="type">科目タイプ *</Label>
                <Select value={type} onValueChange={(v: any) => setType(v)} required>
                  <SelectTrigger id="type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="asset">資産</SelectItem>
                    <SelectItem value="liability">負債</SelectItem>
                    <SelectItem value="equity">純資産</SelectItem>
                    <SelectItem value="revenue">収益</SelectItem>
                    <SelectItem value="expense">費用</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="subType">サブタイプ</Label>
                <Input
                  id="subType"
                  value={subType}
                  onChange={(e) => setSubType(e.target.value)}
                  placeholder="例: 流動資産、固定資産"
                />
              </div>

              <div className="flex items-center justify-between space-x-2">
                <Label htmlFor="isDebitNormal" className="flex-1">
                  借方が正常残高
                </Label>
                <Switch
                  id="isDebitNormal"
                  checked={isDebitNormal}
                  onCheckedChange={setIsDebitNormal}
                />
              </div>

              <div className="flex gap-4 pt-4">
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex-1"
                >
                  {editingAccount ? "更新" : "追加"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDialogOpen(false)}
                >
                  キャンセル
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>勘定科目一覧</CardTitle>
          <CardDescription>
            {accounts?.length || 0}件の勘定科目が登録されています
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>コード</TableHead>
                  <TableHead>科目名</TableHead>
                  <TableHead>タイプ</TableHead>
                  <TableHead>サブタイプ</TableHead>
                  <TableHead>正常残高</TableHead>
                  <TableHead>種別</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts?.map((account) => (
                  <TableRow key={account.id}>
                    <TableCell className="font-mono">{account.code}</TableCell>
                    <TableCell className="font-medium">{account.name}</TableCell>
                    <TableCell>
                      <Badge variant={getTypeBadgeVariant(account.type)}>
                        {getTypeLabel(account.type)}
                      </Badge>
                    </TableCell>
                    <TableCell>{account.subType || "-"}</TableCell>
                    <TableCell>
                      {account.isDebitNormal ? "借方" : "貸方"}
                    </TableCell>
                    <TableCell>
                      {account.isSystem && (
                        <Badge variant="outline" className="text-xs">
                          システム
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(account)}
                          disabled={account.isSystem}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(account.id, account.isSystem)}
                          disabled={account.isSystem || deleteMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
