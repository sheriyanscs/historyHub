export function Footer() {
  return (
    <footer className="border-t mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="flex flex-col items-center md:items-start">
            <span className="font-display font-semibold tracking-tight">HistoryHub</span>
            <span className="text-sm text-muted-foreground">Powered By Buissa</span>
          </div>
        </div>
        <p className="text-xs text-muted-foreground border-t md:border-0">
          © {new Date().getFullYear()} Department of History-CGC
        </p>
      </div>
    </footer>
  );
}
