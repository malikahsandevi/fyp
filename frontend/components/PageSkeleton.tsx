import Header from "./Header";
import Footer from "./Footer";

/**
 * Instant page frame shown by the route-level loading.tsx files the
 * moment a navigation starts, so a click never leaves the user staring
 * at the previous page while the next page's code/data loads. Shapes
 * roughly mirror each page's real layout; colours follow the theme.
 */
function Bar({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-[#E5E7EB] dark:bg-[#26334E] ${className}`}
    />
  );
}

function Card({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return <div className={`card p-6 ${className}`}>{children}</div>;
}

const VARIANTS: Record<string, React.ReactNode> = {
  home: (
    <main>
      <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 lg:px-8">
        <Bar className="h-6 w-44 rounded-full" />
        <Bar className="mt-6 h-12 w-3/4" />
        <Bar className="mt-3 h-12 w-1/2" />
        <Bar className="mt-6 h-5 w-2/3" />
        <div className="mt-8 flex gap-3">
          <Bar className="h-12 w-40 rounded-full" />
          <Bar className="h-12 w-40 rounded-full" />
        </div>
        <Bar className="mt-12 h-72 w-full rounded-3xl" />
      </div>
    </main>
  ),
  history: (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
      <Bar className="h-9 w-64" />
      <Bar className="mt-3 h-5 w-96 max-w-full" />
      <div className="mt-8 flex gap-3">
        <Bar className="h-11 w-44 rounded-full" />
        <Bar className="h-11 w-32 rounded-full" />
      </div>
      <div className="mt-6 grid gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="flex items-center gap-4">
            <Bar className="h-14 w-14 shrink-0 rounded-xl" />
            <div className="flex-1">
              <Bar className="h-5 w-1/3" />
              <Bar className="mt-2 h-4 w-1/4" />
            </div>
            <Bar className="h-9 w-24 rounded-full" />
          </Card>
        ))}
      </div>
    </main>
  ),
  profile: (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
      <Card className="flex items-center gap-5">
        <Bar className="h-20 w-20 shrink-0 rounded-full" />
        <div className="flex-1">
          <Bar className="h-7 w-52" />
          <Bar className="mt-2 h-4 w-64 max-w-full" />
        </div>
      </Card>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Card key={i}>
            <Bar className="h-4 w-24" />
            <Bar className="mt-3 h-8 w-16" />
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <Bar className="h-5 w-40" />
        <Bar className="mt-3 h-4 w-2/3" />
        <Bar className="mt-2 h-4 w-1/2" />
      </Card>
    </main>
  ),
  result: (
    <main className="mx-auto max-w-7xl px-5 pb-20 pt-12 lg:px-8">
      <Card>
        <div className="flex items-center gap-4">
          <Bar className="h-12 w-12 rounded-xl" />
          <div className="flex-1">
            <Bar className="h-6 w-56" />
            <Bar className="mt-2 h-4 w-40" />
          </div>
          <Bar className="h-10 w-36 rounded-full" />
        </div>
      </Card>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Bar className="aspect-square w-full rounded-3xl" />
        <div>
          {[0, 1, 2, 3, 4].map((i) => (
            <Bar key={i} className="mb-3 h-6 w-full" />
          ))}
          <Bar className="mt-5 h-4 w-2/3" />
          <Bar className="mt-2 h-4 w-1/2" />
        </div>
      </div>
    </main>
  ),
  auth: (
    <main className="mx-auto flex max-w-7xl items-center justify-center px-5 py-16 lg:px-8">
      <Card className="w-full max-w-md">
        <Bar className="h-8 w-48" />
        <Bar className="mt-3 h-4 w-64 max-w-full" />
        <Bar className="mt-8 h-12 w-full rounded-xl" />
        <Bar className="mt-4 h-12 w-full rounded-xl" />
        <Bar className="mt-6 h-12 w-full rounded-full" />
      </Card>
    </main>
  ),
  analyze: (
    <main className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
      <Bar className="h-9 w-72" />
      <Bar className="mt-3 h-4 w-96 max-w-full" />
      <Card className="mt-9">
        <Bar className="h-6 w-1/4" />
        <Bar className="mt-6 h-56 w-full rounded-[20px]" />
      </Card>
    </main>
  ),
  models: (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-10 lg:px-8">
      <Bar className="h-9 w-72" />
      <Card>
        <Bar className="h-5 w-1/3" />
        <Bar className="mt-3 h-4 w-2/3" />
        <Bar className="mt-2 h-4 w-1/2" />
      </Card>
      <Card>
        <Bar className="h-5 w-1/4" />
        <Bar className="mt-3 h-4 w-3/5" />
        <Bar className="mt-2 h-4 w-2/5" />
      </Card>
    </main>
  ),
};

export default function PageSkeleton({
  variant,
}: {
  variant: keyof typeof VARIANTS;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFBF4] to-white dark:from-[#0B1220] dark:to-[#0B1220]">
      <Header />
      {VARIANTS[variant]}
      <Footer />
    </div>
  );
}
