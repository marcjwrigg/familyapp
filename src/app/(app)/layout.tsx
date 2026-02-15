import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/shared/bottom-nav";
import { NativeBridge } from "@/components/shared/native-bridge";
import { OfflineBanner } from "@/components/shared/offline-banner";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <OfflineBanner />
      <NativeBridge />
      <main className="flex-1 pb-20">{children}</main>
      <BottomNav />
    </div>
  );
}
