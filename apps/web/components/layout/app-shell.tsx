import { AppBar } from "@/components/ds/app-bar";

/** The frame of the admin pages (Upload, the module builder): the app bar on
    the light design system. Browse and Modules draw their own. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-page font-ui text-ink">
      <AppBar />
      {children}
    </div>
  );
}
