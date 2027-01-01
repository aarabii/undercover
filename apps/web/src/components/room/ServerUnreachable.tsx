import StatusBanner from "@/components/common/StatusBanner";

export default function ServerUnreachable() {
  return (
    <StatusBanner variant="warning">
      Can't reach the server. Still trying, and you can head back to the menu any time.
    </StatusBanner>
  );
}

export function HostNotReady() {
  return <StatusBanner variant="info">The host is still setting up. Knocking again every few seconds.</StatusBanner>;
}
