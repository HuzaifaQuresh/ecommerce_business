import { createFileRoute } from "@tanstack/react-router";
import { DashboardPageHeader } from "@/components/site/PageLayout";
import { MediaLibrary } from "@/components/admin/MediaLibrary";

export const Route = createFileRoute("/admin/media")({ component: AdminMedia });

function AdminMedia() {
  return (
    <div className="space-y-4">
      <DashboardPageHeader
        title="Media library"
        description="Every photo uploaded to the website. Upload new photos here, then pick them in the product editor. Click a photo to copy its link."
      />
      <div className="rounded-xl border bg-card p-4 shadow-xs">
        <MediaLibrary />
      </div>
    </div>
  );
}
