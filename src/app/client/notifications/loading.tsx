import { AppPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <AppPageSkeleton stats={0} rows={5} label="Loading notifications" />;
}
