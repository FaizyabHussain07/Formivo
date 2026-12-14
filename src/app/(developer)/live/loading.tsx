import { AppPageSkeleton } from "@/components/ui/page-skeletons";

export default function Loading() {
  return <AppPageSkeleton stats={0} rows={4} label="Loading live activity" />;
}
