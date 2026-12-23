import StatusBanner from "@/components/common/StatusBanner";

export default function ServerUnreachable() {
  return (
    <StatusBanner variant="warning">
      Can't reach the server. Still trying, and you can head back to the menu any time.
    </StatusBanner>
  );
}
