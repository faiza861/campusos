import PageSkeleton from "./components/Skeletons";

export default function Loading() {
  return (
    <div aria-busy="true" role="status" aria-label="Loading page">
      <PageSkeleton variant="dashboard" bare />
    </div>
  );
}
