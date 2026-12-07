import { PrinterDeviceSetup } from "@/components/PrinterDeviceSetup";
import { Panel, SectionTitle } from "@/components/ui";

export default function SupplierPrintersPage() {
  return (
    <div>
      <SectionTitle title="Printers" subtitle="Connect the Bluetooth printers used on this device." />
      <Panel className="mb-4 p-4 text-sm leading-relaxed text-cream/60">
        Pair the kitchen and cashier printers once on this phone or tablet. The device remembers them, keeps the
        connection open, and reconnects automatically after a reload where Chrome allows it.
      </Panel>
      <PrinterDeviceSetup />
    </div>
  );
}
