import BrandLoader from "@/components/BrandLoader";

/**
 * Root loading state (initial load / cold start of the home route): the
 * branded loader. Inner routes keep their PageSkeleton loading.tsx files,
 * which mirror each page's layout once the app shell is warm.
 */
export default function Loading() {
  return <BrandLoader />;
}
