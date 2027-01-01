import type { ReactNode, Ref } from "react";
import { Panel } from "@/components/ui/panel";

interface NoticeCardProps {
  /** A picture or a spinner over the title. */
  icon?: ReactNode;
  title: ReactNode;
  /** Most notices are a whole screen, so the title is its h1. */
  as?: "h1" | "h2";
  titleRef?: Ref<HTMLHeadingElement>;
  /** One or two sentences under the title. */
  text?: ReactNode;
  /** Buttons, stacked. */
  children?: ReactNode;
  role?: "alert";
}

/** One message in the middle of the screen: waiting, thrown out, crashed. */
export default function NoticeCard({ icon, title, as: Title = "h1", titleRef, text, children, role }: NoticeCardProps) {
  return (
    <Panel role={role} className="mx-auto flex w-full max-w-md flex-col items-center gap-6 text-center">
      {icon}
      <div className="space-y-2">
        <Title ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="type-title">
          {title}
        </Title>
        {text && <p className="text-ink-muted">{text}</p>}
      </div>
      {children && <div className="flex w-full flex-col gap-4 has-[>:only-child:empty]:hidden">{children}</div>}
    </Panel>
  );
}
