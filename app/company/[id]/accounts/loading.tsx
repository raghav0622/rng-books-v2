import { PageSkeleton } from "@/components/Skeletons";

export default function SectionLoading() {
  return <PageSkeleton stats={false} rows={10} />;
}
