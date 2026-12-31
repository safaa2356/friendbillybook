import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ToastProvider } from "@/components/ui/Toast";
import TopNav from "@/components/layout/TopNav";
import LeftSidebar from "@/components/layout/LeftSidebar";
import RightSidebar from "@/components/layout/RightSidebar";
import MobileNav from "@/components/layout/MobileNav";
import MessengerPanel from "@/components/layout/MessengerPanel";
import AppShellClient from "@/components/layout/AppShellClient";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.isSuspended) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <div className="fbb-card max-w-md p-8 text-center">
          <p className="text-4xl">🚫</p>
          <h1 className="mt-3 text-xl font-bold">Your account is suspended</h1>
          <p className="mt-2 text-sm text-ink-600">
            {user.name === undefined ? "" : ""}
            This account has been paused by the FRIENDBILLY moderation team.
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Reason: {process.env.NODE_ENV === "production" ? "See your email for details" : "policy violation"}
          </p>
          <a href="/api/auth/logout" className="fbb-btn-secondary mt-5 inline-flex">
            Log out
          </a>
        </div>
      </main>
    );
  }

  return (
    <ToastProvider>
      <AppShellClient
        me={{
          id: user.id,
          name: user.name,
          username: user.username,
          role: user.role,
          avatarUrl: user.avatarUrl,
        }}
      >
        <div className="mx-auto flex w-full max-w-[1600px]">
          <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[240px] shrink-0 border-r border-ink-100 bg-white lg:block">
            <LeftSidebar role={user.role} />
          </aside>
          <main className="min-w-0 flex-1 pb-16 md:pb-0">{children}</main>
          <RightSidebar />
        </div>
        <MobileNav username={user.username} avatarUrl={user.avatarUrl} name={user.name} />
      </AppShellClient>
    </ToastProvider>
  );
}
