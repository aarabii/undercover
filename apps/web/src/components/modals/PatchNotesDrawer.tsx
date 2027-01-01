import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronDown, ShieldAlert, Sparkles, TrendingUp, Wrench, type LucideIcon } from "lucide-react";
import IconTile from "@/components/common/IconTile";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogOverlay,
  DialogPortal,
  useDialogFocus,
} from "@/components/ui/dialog";
import { Panel } from "@/components/ui/panel";
import { CURRENT_VERSION, PATCH_NOTES, type PatchNoteItem, type PatchRelease } from "@/lib/patchNotes";

/** The order the kinds are listed in, and how each one looks. */
const KINDS: { type: PatchNoteItem["type"]; label: string; Icon: LucideIcon; fill: string }[] = [
  { type: "new", label: "New", Icon: Sparkles, fill: "bg-amber-base" },
  { type: "improved", label: "Improved", Icon: TrendingUp, fill: "bg-sky-tint" },
  { type: "fixed", label: "Fixed", Icon: Wrench, fill: "bg-paper" },
  { type: "security", label: "Security", Icon: ShieldAlert, fill: "bg-ink text-paper" },
];

function Changes({ items, as: Kind }: { items: PatchNoteItem[]; as: "h4" | "h5" }) {
  return (
    <div className="flex flex-col gap-6">
      {KINDS.map(({ type, label, Icon, fill }) => {
        const texts = items.filter((item) => item.type === type).map((item) => item.text);
        if (texts.length === 0) return null;
        return (
          <section key={type} className="flex flex-col gap-2">
            <Kind className="type-heading flex items-center gap-2">
              <IconTile size="sm" fill={fill}>
                <Icon aria-hidden="true" className="size-4" />
              </IconTile>
              {label}
            </Kind>
            <ul className="flex flex-col gap-2 border-l-thin border-ink pl-4">
              {texts.map((text, index) => (
                <li key={index} className="wrap-anywhere">
                  {text}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** The newest release: an open folder, with the version on its tab. */
function OpenCase({ version, date, title, summary, items }: PatchRelease) {
  return (
    <article className="flex flex-col">
      {/* Reversed, so that the badge goes above the tab when there is no room beside it. */}
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-1">
        <p className="type-code ml-4 rounded-t-base border-thick border-b-0 border-ink bg-amber-base px-4 pt-1 text-title">
          {version}
        </p>
        <Badge className="mb-2 rotate-2">Latest Dispatch</Badge>
      </div>
      <Panel level="inset" className="flex flex-col gap-6 border-thick shadow-brutal sm:p-6">
        <div className="flex flex-col gap-2 border-b-thin border-ink pb-4 wrap-anywhere">
          <p className="type-label text-ink-muted">{date}</p>
          <h3 className="type-title">{title}</h3>
          <p className="text-ink-muted">{summary}</p>
        </div>
        <Changes items={items} as="h4" />
      </Panel>
    </article>
  );
}

/** An older release, folded until somebody asks. */
function ClosedCase({ version, date, title, summary, items }: PatchRelease) {
  return (
    <Panel as="li" level="inset" className="p-0">
      <details className="group">
        <summary className="flex cursor-pointer scroll-my-2 list-none items-center gap-4 rounded-base p-4 hover:bg-sky-fade [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 wrap-anywhere">
            <span className="type-label block text-ink-muted">
              <span className="normal-case">{version}</span> • {date}
            </span>
            <span className="type-heading block">{title}</span>
          </span>
          <ChevronDown aria-hidden="true" className="size-6 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="flex flex-col gap-6 border-t-thin border-ink p-4">
          {/* Some screen readers skip headings in a summary, and the ones below need to belong to something. */}
          <h4 className="sr-only">
            {version}, {title}
          </h4>
          <p className="text-ink-muted">{summary}</p>
          <Changes items={items} as="h5" />
        </div>
      </details>
    </Panel>
  );
}

interface PatchNotesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function PatchNotesDrawer({ open, onOpenChange }: PatchNotesDrawerProps) {
  const focus = useDialogFocus();
  const [latest, ...older] = PATCH_NOTES;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />

        {/* A bottom sheet on phones, a right-hand drawer from sm up. The notes scroll between the two
            bars; with very large text the bars leave them no room, and the whole sheet scrolls. */}
        <DialogPrimitive.Content
          {...focus}
          className="glass-overlay glass-lit fixed inset-x-0 bottom-0 z-dialog flex max-h-[90dvh] flex-col overflow-y-auto rounded-b-none pr-[env(safe-area-inset-right)] border-x-0 border-b-0 text-ink outline-none data-[state=closed]:animate-out data-[state=open]:animate-in max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:slide-in-from-bottom sm:top-0 sm:left-auto sm:h-dvh sm:max-h-dvh sm:w-128 sm:rounded-none sm:border-t-0 sm:border-l-thick sm:data-[state=closed]:slide-out-to-right sm:data-[state=open]:slide-in-from-right"
        >
          <div className="flex shrink-0 items-start justify-between gap-4 border-b-thick border-ink p-4 sm:p-6">
            <div className="min-w-0">
              <DialogPrimitive.Title className="type-title">Field Patch Notes</DialogPrimitive.Title>
              <DialogPrimitive.Description className="type-quip">
                What changed, and who to blame.
              </DialogPrimitive.Description>
            </div>
            <DialogCloseButton label="Close patch notes" />
          </div>

          <div
            data-scroll-body
            tabIndex={-1}
            // relative, or the hidden headings would stretch the sheet instead of this
            className="relative flex min-h-32 flex-1 flex-col gap-8 overflow-y-auto overscroll-contain p-4 outline-none sm:p-6"
          >
            <OpenCase {...latest} />

            {older.length > 0 && (
              <section className="flex flex-col gap-4">
                <h3 className="type-label text-ink-muted">Closed cases</h3>
                <ul className="flex flex-col gap-2">
                  {older.map((release) => (
                    <ClosedCase key={release.version} {...release} />
                  ))}
                </ul>
              </section>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-4 border-t-thick border-ink p-4 pb-[max(--spacing(4),env(safe-area-inset-bottom))] sm:px-6">
            <span className="type-hint hidden sm:inline">Undercover {CURRENT_VERSION} • Public Release</span>
            <DialogClose asChild>
              <Button type="button" className="h-auto min-h-12 w-full whitespace-normal sm:w-auto">
                Understood, Case Closed
              </Button>
            </DialogClose>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
