export default function LoadingScreen() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <span className="h-10 w-10 animate-spin rounded-full border-4 border-neutral-200 border-t-primary-700" aria-hidden="true" />
        <span className="text-sm font-medium text-neutral-600">Loading...</span>
      </div>
    </div>
  );
}
