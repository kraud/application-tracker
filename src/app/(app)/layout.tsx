export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto max-w-[1200px] px-6 py-6" aria-label="Dashboard">
        {children}
      </main>
    </div>
  );
}
