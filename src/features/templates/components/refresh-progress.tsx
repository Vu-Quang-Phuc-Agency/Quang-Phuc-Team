import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export function RefreshProgress({
  progress,
  onStop,
}: {
  progress: { done: number; total: number };
  onStop: () => void;
}) {
  return (
    <Card className="flex flex-col gap-3" role="status">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">
            {progress.total > 0
              ? `Đang cập nhật ${progress.done}/${progress.total} mẫu`
              : "Đang đọc số liệu từ CapCut…"}
          </p>
          <p className="text-caption text-muted">Hãy giữ trang này mở đến khi xong.</p>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={onStop}>
          Dừng
        </Button>
      </div>
      <Progress
        value={progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0}
        label="Tiến độ cập nhật"
      />
    </Card>
  );
}
