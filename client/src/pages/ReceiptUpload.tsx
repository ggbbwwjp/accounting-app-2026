import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileImage, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function ReceiptUpload() {
  const [, setLocation] = useLocation();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadMutation = trpc.receipts.upload.useMutation({
    onSuccess: (data) => {
      toast.success("領収書をアップロードしました", {
        description: data.ocrData ? "OCR処理が完了しました" : "OCR処理に失敗しました",
      });
      setSelectedFile(null);
      setPreviewUrl(null);
      setUploading(false);
      
      // 確認画面に遷移
      setTimeout(() => {
        setLocation("/receipts/confirm");
      }, 1000);
    },
    onError: (error) => {
      toast.error("アップロードに失敗しました", {
        description: error.message,
      });
      setUploading(false);
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // ファイルサイズチェック（16MB制限）
    if (file.size > 16 * 1024 * 1024) {
      toast.error("ファイルサイズが大きすぎます", {
        description: "16MB以下のファイルを選択してください",
      });
      return;
    }

    // 画像形式チェック
    if (!file.type.startsWith("image/")) {
      toast.error("画像ファイルを選択してください");
      return;
    }

    setSelectedFile(file);

    // プレビュー生成
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);

    // Base64エンコード
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = (e.target?.result as string).split(",")[1];
      
      await uploadMutation.mutateAsync({
        fileName: selectedFile.name,
        fileData: base64,
        mimeType: selectedFile.type,
      });
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const fakeEvent = {
        target: { files: [file] },
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      handleFileSelect(fakeEvent);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">領収書アップロード</h1>
        <p className="text-muted-foreground mt-2">
          領収書画像をアップロードして自動的に仕訳を生成します
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>画像をアップロード</CardTitle>
          <CardDescription>
            領収書の写真またはスキャン画像を選択してください（最大16MB）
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
              onChange={handleFileSelect}
              className="hidden"
            />
            
            {previewUrl ? (
              <div className="space-y-4">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="max-h-64 mx-auto rounded-lg shadow-md"
                />
                <p className="text-sm text-muted-foreground">{selectedFile?.name}</p>
              </div>
            ) : (
              <div className="space-y-4">
                <FileImage className="h-16 w-16 mx-auto text-muted-foreground" />
                <div>
                  <p className="text-lg font-medium">
                    クリックまたはドラッグ&ドロップ
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    JPG、PNG、WEBP形式に対応
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Upload Button */}
          {selectedFile && (
            <div className="flex gap-4">
              <Button
                onClick={handleUpload}
                disabled={uploading}
                className="flex-1"
                size="lg"
              >
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    処理中...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    アップロードして解析
                  </>
                )}
              </Button>
              
              <Button
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}
                variant="outline"
                size="lg"
                disabled={uploading}
              >
                キャンセル
              </Button>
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
        </CardContent>
      </Card>
    </div>
  );
}
