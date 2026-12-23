import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface RoomScreenProps {
  children: ReactNode;
  className?: string;
}

/**
 * The column every screen inside a room sits in. It fills the height, so a BottomBar
 * placed last rests on the screen's bottom edge even when there is little above it.
 */
export default function RoomScreen({ children, className }: RoomScreenProps) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 font-para lg:max-w-none [&>[data-slot=bottom-bar]]:mt-auto",
        className
      )}
    >
      {children}
    </div>
  );
}
