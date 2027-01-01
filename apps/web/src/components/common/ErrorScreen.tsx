import * as React from "react";
import NoticeCard from "@/components/common/NoticeCard";
import { Button } from "@/components/ui/button";

export function ErrorScreen() {
  const heading = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => heading.current?.focus(), []);

  return (
    <div className="my-auto">
      <NoticeCard
        role="alert"
        title="The case file caught fire"
        titleRef={heading}
        text="This screen crashed. Reload to get back in, or return to the menu and start over."
      >
        <Button type="button" size="lg" onClick={() => window.location.reload()}>
          Reload
        </Button>
        {/* A full page load, not React state: whatever broke must not survive it. */}
        <Button asChild size="lg" variant="outline">
          <a href="/play">Back to menu</a>
        </Button>
      </NoticeCard>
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
