// Shown wherever a person's answers or their clone are about to be used, while the app
// runs on Google's free AI plan (lib/engine.ts DIRECT_GOOGLE). On that plan Google may use
// and review what is sent, which the Gateway models don't, so people are told before
// they write anything and before a clone built earlier goes on a date.
export function GoogleNotice({ className = "" }: { className?: string }) {
  return (
    <p className={`rounded-2xl border border-line bg-soft px-4 py-3 text-sm ${className}`}>
      <strong>One thing to know today.</strong> We&apos;re running on Google&apos;s free AI plan. Google may use what you write here, and what
      your clone says, to improve its services, and its reviewers may read it. Other students still never see your answers. Leave out
      anything you&apos;d rather keep to yourself.
    </p>
  );
}
