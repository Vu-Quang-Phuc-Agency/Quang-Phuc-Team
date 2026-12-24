export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-1 px-4 py-6 text-caption text-muted sm:flex-row sm:justify-between sm:px-6">
        <p>© {new Date().getFullYear()} Agency Quang Phúc</p>
        <p>Không phải trang chính thức của CapCut</p>
      </div>
    </footer>
  );
}
