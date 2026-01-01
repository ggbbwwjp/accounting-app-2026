import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileImage, Loader2, CheckCircle2, X, AlertCircle, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { Progress } from "@/components/ui/progress";

interface UploadFile {
  file: File;
  previewUrl: string;
  status: "pending" | "uploading" | "success" | "error" | "duplicate";
  progress: number;
  error?: string;
  receiptId?: number;
  isDuplicate?: boolean;
  duplicateReceipt?: any;
}

export default function ReceiptUpload() {
  const [, setLocation] = useLocation();
  const [selectedFiles, setSelectedFiles] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = trpc.receipts.upload.useMutation();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const validFiles: UploadFile[] = [];

    for (const file of files) {
      // ファイルサイズチェック（16MB制限）
      if (file.size > 16 * 1024 * 1024) {
        toast.error(`${file.name}: ファイルサイズが大きすぎます`, {
          description: "16MB以下のファイルを選択してください",
        });
        continue;
      }

      // 画像形式チェック
      if (!file.type.startsWith("image/")) {
        toast.error(`${file.name}: 画像ファイルを選択してください`);
        continue;
      }

      // プレビュー生成
      const reader = new FileReader();
      reader.onload = (e) => {
        const previewUrl = e.target?.result as string;
        setSelectedFiles((prev) => {
          const index = prev.findIndex((f) => f.file === file);
          if (index >= 0) {
            const updated = [...prev];
            updated[index] = { ...updated[index], previewUrl };
            return updated;
          }
          return prev;
        });
      };
      reader.readAsDataURL(file);

      validFiles.push({
        file,
        previewUrl: "",
        status: "pending",
        progress: 0,
      });
    }

    setSelectedFiles((prev) => [...prev, ...validFiles]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUploadAll = async () => {
    if (selectedFiles.length === 0) return;

    setUploading(true);

    // Upload files sequentially to avoid overwhelming the server
    for (let i = 0; i < selectedFiles.length; i++) {
      const fileItem = selectedFiles[i];
      
      if (fileItem.status === "success") continue;

      // Update status to uploading
      setSelectedFiles((prev) => {
        const updated = [...prev];
        updated[i] = { ...updated[i], status: "uploading", progress: 0 };
        return updated;
      });

      try {
        // Convert to base64
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const result = (e.target?.result as string).split(",")[1];
            resolve(result);
          };
          reader.onerror = reject;
          reader.readAsDataURL(fileItem.file);
        });

        // Simulate progress
        setSelectedFiles((prev) => {
          const updated = [...prev];
          updated[i] = { ...updated[i], progress: 50 };
          return updated;
        });

        // Upload
        const result = await uploadMutation.mutateAsync({
          fileName: fileItem.file.name,
          fileData: base64,
          mimeType: fileItem.file.type,
        });

        // Check for duplicate
        if (result.isDuplicate) {
          setSelectedFiles((prev) => {
            const updated = [...prev];
            updated[i] = {
              ...updated[i],
              status: "duplicate",
              progress: 0,
              isDuplicate: true,
              duplicateReceipt: result.duplicateReceipt,
              error: result.error || "この領収書はすでにアップロードされています",
            };
            return updated;
          });
        } else {
          // Update status to success
          setSelectedFiles((prev) => {
            const updated = [...prev];
            updated[i] = {
              ...updated[i],
              status: "success",
              progress: 100,
              receiptId: result.receiptId,
            };
            return updated;
          });
        }
      } catch (error: any) {
        // Update status to error
        setSelectedFiles((prev) => {
          const updated = [...prev];
          updated[i] = {
            ...updated[i],
            status: "error",
            progress: 0,
            error: error.message || "アップロードに失敗しました",
          };
          return updated;
        });
      }
    }

    setUploading(false);

    // Check results
    const successCount = selectedFiles.filter((f) => f.status === "success").length;
    const errorCount = selectedFiles.filter((f) => f.status === "error").length;
    const duplicateCount = selectedFiles.filter((f) => f.status === "duplicate").length;

    if (successCount > 0) {
      const messages = [];
      if (errorCount > 0) messages.push(`${errorCount}件が失敗`);
      if (duplicateCount > 0) messages.push(`${duplicateCount}件が重複`);
      
      toast.success(`${successCount}件の領収書をアップロードしました`, {
        description: messages.length > 0 ? messages.join("、") : "OCR処理が完了しました",
      });

      // 確認画面に遷移
      setTimeout(() => {
        setLocation("/receipts/confirm");
      }, 2000);
    } else {
      toast.error("すべてのアップロードに失敗しました");
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (files.length > 0) {
      const fakeEvent = {
        target: { files },
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      handleFileSelect(fakeEvent);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const pendingCount = selectedFiles.filter((f) => f.status === "pending").length;
  const successCount = selectedFiles.filter((f) => f.status === "success").length;
  const errorCount = selectedFiles.filter((f) => f.status === "error").length;
  const duplicateCount = selectedFiles.filter((f) => f.status === "duplicate").length;

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">領収書アップロード</h1>
        <p className="text-muted-foreground mt-2">
          複数の領収書画像を一度にアップロードして自動的に仕訳を生成します
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>画像をアップロード</CardTitle>
          <CardDescription>
            領収書の写真またはスキャン画像を選択してください（最大16MB、複数選択可）
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-border rounded-lg p-12 text-center cursor-pointer hover:border-primary transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
            
            <div className="space-y-4">
              <FileImage className="h-16 w-16 mx-auto text-muted-foreground" />
              <div>
                <p className="text-lg font-medium">
                  クリックまたはドラッグ&ドロップ
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  JPG、PNG、WEBP形式に対応（複数選択可）
                </p>
              </div>
            </div>
          </div>

          {/* File List */}
          {selectedFiles.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">
                  選択済みファイル ({selectedFiles.length}件)
                </h3>
                {(successCount > 0 || errorCount > 0 || duplicateCount > 0) && (
                  <span className="text-sm text-muted-foreground">
                    {successCount > 0 && `成功: ${successCount}件`}
                    {errorCount > 0 && ` / 失敗: ${errorCount}件`}
                    {duplicateCount > 0 && ` / 重複: ${duplicateCount}件`}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {selectedFiles.map((fileItem, index) => (
                  <Card key={index} className="overflow-hidden">
                    <div className="relative">
                      {fileItem.previewUrl && (
                        <img
                          src={fileItem.previewUrl}
                          alt={fileItem.file.name}
                          className="w-full h-40 object-cover"
                        />
                      )}
                      {fileItem.status === "pending" && !uploading && (
                        <Button
                          size="icon"
                          variant="destructive"
                          className="absolute top-2 right-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFile(index);
                          }}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                      {fileItem.status === "success" && (
                        <div className="absolute top-2 right-2 bg-chart-2 text-white rounded-full p-1">
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                      )}
                      {fileItem.status === "error" && (
                        <div className="absolute top-2 right-2 bg-destructive text-white rounded-full p-1">
                          <AlertCircle className="h-5 w-5" />
                        </div>
                      )}
                      {fileItem.status === "duplicate" && (
                        <div className="absolute top-2 right-2 bg-yellow-500 text-white rounded-full p-1">
                          <AlertTriangle className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <CardContent className="p-3 space-y-2">
                      <p className="text-sm font-medium truncate" title={fileItem.file.name}>
                        {fileItem.file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(fileItem.file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                      
                      {fileItem.status === "uploading" && (
                        <div className="space-y-1">
                          <Progress value={fileItem.progress} className="h-2" />
                          <p className="text-xs text-muted-foreground">アップロード中...</p>
                        </div>
                      )}
                      
                      {fileItem.status === "success" && (
                        <p className="text-xs text-chart-2">アップロード完了</p>
                      )}
                      
                      {fileItem.status === "error" && (
                        <p className="text-xs text-destructive">{fileItem.error}</p>
                      )}
                      
                      {fileItem.status === "duplicate" && (
                        <div className="space-y-1">
                          <p className="text-xs text-yellow-600 font-medium">重複検出</p>
                          <p className="text-xs text-muted-foreground">{fileItem.error}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Upload Button */}
              <div className="flex gap-4">
                <Button
                  onClick={handleUploadAll}
                  disabled={uploading || pendingCount === 0}
                  className="flex-1"
                  size="lg"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      処理中... ({successCount + errorCount}/{selectedFiles.length})
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      {pendingCount}件をアップロードして解析
                    </>
                  )}
                </Button>
                
                {!uploading && (
                  <Button
                    onClick={() => setSelectedFiles([])}
                    variant="outline"
                    size="lg"
                  >
                    すべてクリア
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">アップロードのヒント</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-chart-2 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">明瞭な画像を使用</p>
              <p className="text-sm text-muted-foreground">
                文字がはっきりと読める高解像度の画像をご使用ください
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-chart-2 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">全体を撮影</p>
              <p className="text-sm text-muted-foreground">
                日付、金額、取引先名、商品名が含まれるように撮影してください
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-chart-2 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">適切な照明</p>
              <p className="text-sm text-muted-foreground">
                影や反射を避け、明るい場所で撮影してください
              </p>
            </div>
          </div>
          
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-chart-2 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">複数ファイルの一括アップロード</p>
              <p className="text-sm text-muted-foreground">
                複数の領収書を選択して、まとめて処理できます
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
