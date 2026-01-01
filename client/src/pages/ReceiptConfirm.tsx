import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckCircle2, XCircle, Loader2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

export default function ReceiptConfirm() {
  const utils = trpc.useUtils();
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  
  // Form state
  const [debitAccountId, setDebitAccountId] = useState<string>("");
  const [creditAccountId, setCreditAccountId] = useState<string>("");
  const [fiscalYear, setFiscalYear] = useState<string>(new Date().getFullYear().toString());

  const { data: receipts, isLoading } = trpc.receipts.listPending.useQuery();
  const { data: accounts } = trpc.accountCategories.listAll.useQuery();

  const generateJournalMutation = trpc.journalEntries.generateFromReceipt.useMutation({
    onSuccess: () => {
      toast.success("仕訳を生成しました");
      utils.receipts.listPending.invalidate();
      utils.dashboard.stats.invalidate();
      setDialogOpen(false);
      setSelectedReceipt(null);
    },
    onError: (error) => {
      toast.error("仕訳の生成に失敗しました", {
        description: error.message,
      });
    },
  });

  const updateStatusMutation = trpc.receipts.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("領収書を却下しました");
      utils.receipts.listPending.invalidate();
      utils.dashboard.stats.invalidate();
    },
    onError: (error) => {
      toast.error("更新に失敗しました", {
        description: error.message,
      });
    },
  });

  const handleConfirm = (receipt: any) => {
    setSelectedReceipt(receipt);
    
    // Set suggested accounts if available
    if (receipt.suggestedDebitAccountId) {
      setDebitAccountId(receipt.suggestedDebitAccountId.toString());
    } else {
      setDebitAccountId("");
    }
    
    if (receipt.suggestedCreditAccountId) {
      setCreditAccountId(receipt.suggestedCreditAccountId.toString());
    } else {
      setCreditAccountId("");
    }
    
    setDialogOpen(true);
  };

  const handleReject = (receiptId: number) => {
    if (confirm("この領収書を却下しますか？")) {
      updateStatusMutation.mutate({
        id: receiptId,
        status: "rejected",
      });
    }
  };

  const handleSubmit = () => {
    if (!selectedReceipt || !debitAccountId || !creditAccountId) {
      toast.error("すべての項目を入力してください");
      return;
    }

    generateJournalMutation.mutate({
      receiptId: selectedReceipt.id,
      debitAccountId: parseInt(debitAccountId),
      creditAccountId: parseInt(creditAccountId),
      fiscalYear: parseInt(fiscalYear),
    });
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
      <div>
        <h1 className="text-3xl font-bold tracking-tight">領収書確認</h1>
        <p className="text-muted-foreground mt-2">
          OCRで抽出されたデータを確認して仕訳を生成します
        </p>
      </div>

      {!receipts || receipts.length === 0 ? (
        <Card>
          <CardContent className="py-12">
            <div className="text-center space-y-4">
              <ImageIcon className="h-16 w-16 mx-auto text-muted-foreground" />
              <div>
                <p className="text-lg font-medium">確認待ちの領収書はありません</p>
                <p className="text-sm text-muted-foreground mt-1">
                  領収書をアップロードすると、ここに表示されます
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {receipts.map((receipt) => (
            <Card key={receipt.id} className="overflow-hidden">
              <div className="aspect-video bg-muted relative">
                <img
                  src={receipt.imageUrl}
                  alt="Receipt"
                  className="w-full h-full object-cover"
                />
              </div>
              <CardHeader>
                <CardTitle className="text-lg">{receipt.ocrVendor || "取引先不明"}</CardTitle>
                <CardDescription>
                  {receipt.ocrDate 
                    ? new Date(receipt.ocrDate).toLocaleDateString('ja-JP')
                    : "日付不明"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">金額:</span>
                    <span className="font-semibold">
                      ¥{receipt.ocrAmount ? parseFloat(receipt.ocrAmount).toLocaleString() : "0"}
                    </span>
                  </div>
                  <div className="text-sm">
                    <span className="text-muted-foreground">摘要:</span>
                    <p className="mt-1">{receipt.ocrDescription || "なし"}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => handleConfirm(receipt)}
                    className="flex-1"
                    size="sm"
                  >
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    確認
                  </Button>
                  <Button
                    onClick={() => handleReject(receipt.id)}
                    variant="outline"
                    size="sm"
                    disabled={updateStatusMutation.isPending}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    却下
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Confirmation Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>仕訳の確認と生成</DialogTitle>
            <DialogDescription>
              勘定科目を選択して仕訳を生成します
            </DialogDescription>
          </DialogHeader>

          {selectedReceipt && (
            <div className="space-y-6">
              {/* Receipt Info */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted rounded-lg">
                <div>
                  <Label className="text-xs text-muted-foreground">日付</Label>
                  <p className="font-medium">
                    {selectedReceipt.ocrDate 
                      ? new Date(selectedReceipt.ocrDate).toLocaleDateString('ja-JP')
                      : "不明"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">金額</Label>
                  <p className="font-medium">
                    ¥{selectedReceipt.ocrAmount ? parseFloat(selectedReceipt.ocrAmount).toLocaleString() : "0"}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">取引先</Label>
                  <p className="font-medium">{selectedReceipt.ocrVendor || "不明"}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">摘要</Label>
                  <p className="font-medium">{selectedReceipt.ocrDescription || "なし"}</p>
                </div>
              </div>

              {/* Account Selection */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="debitAccount">借方勘定科目</Label>
                    {selectedReceipt?.suggestedDebitAccountId && (
                      <span className="text-xs text-muted-foreground bg-accent/20 px-2 py-1 rounded">
                        AI推奨
                      </span>
                    )}
                  </div>
                  <Select value={debitAccountId} onValueChange={setDebitAccountId}>
                    <SelectTrigger id="debitAccount">
                      <SelectValue placeholder="勘定科目を選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts?.map((account) => (
                        <SelectItem key={account.id} value={account.id.toString()}>
                          {account.code} - {account.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="creditAccount">貸方勘定科目</Label>
                    {selectedReceipt?.suggestedCreditAccountId && (
                      <span className="text-xs text-muted-foreground bg-accent/20 px-2 py-1 rounded">
                        AI推奨
                      </span>
                    )}
                  </div>
                  <Select value={creditAccountId} onValueChange={setCreditAccountId}>
                    <SelectTrigger id="creditAccount">
                      <SelectValue placeholder="勘定科目を選択" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts?.map((account) => (
                        <SelectItem key={account.id} value={account.id.toString()}>
                          {account.code} - {account.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fiscalYear">会計年度</Label>
                  <Input
                    id="fiscalYear"
                    type="number"
                    value={fiscalYear}
                    onChange={(e) => setFiscalYear(e.target.value)}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-4">
                <Button
                  onClick={handleSubmit}
                  disabled={generateJournalMutation.isPending}
                  className="flex-1"
                >
                  {generateJournalMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      処理中...
                    </>
                  ) : (
                    "仕訳を生成"
                  )}
                </Button>
                <Button
                  onClick={() => setDialogOpen(false)}
                  variant="outline"
                  disabled={generateJournalMutation.isPending}
                >
                  キャンセル
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
