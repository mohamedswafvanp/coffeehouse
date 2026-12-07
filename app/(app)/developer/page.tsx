import { DeveloperCredit, Panel, SectionTitle } from "@/components/ui";

export default function DeveloperPage() {
  return (
    <div>
      <SectionTitle title="Developer Info" subtitle="SafBinaries and the developer behind this app." />
      <Panel className="p-4">
        <DeveloperCredit detailed />
      </Panel>
    </div>
  );
}
