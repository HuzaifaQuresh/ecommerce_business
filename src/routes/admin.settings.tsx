import { createFileRoute } from "@tanstack/react-router";
import { SettingsEditor } from "@/components/admin/SiteSettingsEditor";

export const Route = createFileRoute("/admin/settings")({ component: AdminSettingsPage });

function AdminSettingsPage() {
  return (
    <SettingsEditor
      sections={["settings-store", "settings-checkout"]}
      title="Settings"
      description="Store details (name, contact, logo, WhatsApp) and checkout (tax, payments, delivery). Website pages are edited under Website → Pages."
    />
  );
}
