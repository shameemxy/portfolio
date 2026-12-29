import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="section grid min-h-svh place-content-center justify-items-center gap-6 text-center">
      <h1>This page isn&apos;t here.</h1>
      <p className="text-ink-3">The address may be old or mistyped.</p>
      <Button href="/" arrow>
        Go to the front page
      </Button>
    </main>
  );
}
