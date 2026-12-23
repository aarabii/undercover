import * as React from "react";
import { Button } from "@/components/ui/button";

export function ErrorScreen() {
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => heading.current?.focus(), []);

  return (
    <div role="alert" className="mx-auto my-auto flex w-full max-w-md flex-col gap-4 rounded-base border-[3px] border-black bg-paper p-6 text-center shadow-brutal">
      <h1 ref={heading} tabIndex={-1} className="font-heading text-xl font-black text-ink focus:outline-none">
        The case file caught fire
      </h1>
      <p className="text-sm font-medium text-ink-muted">
        This screen crashed. Reload to get back in, or return to the menu and start over.
      </p>
      <Button type="button" size="lg" className="w-full" onClick={() => window.location.reload()}>
        Reload
      </Button>
      {/* A full page load, not React state: whatever broke must not survive it. */}
      <Button asChild size="lg" variant="outline" className="w-full">
        <a href="/play">Back to menu</a>
      </Button>
    </div>
  );
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <ErrorScreen /> : this.props.children;
  }
}
