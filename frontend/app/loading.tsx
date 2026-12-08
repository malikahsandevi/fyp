import BrandLoader from "@/components/BrandLoader";

/**
 * Root loading state (initial load / cold start of the home route): the
 * branded loader. Every inner route's loading.tsx uses the same
 * BrandLoader, so the branded custom loading is the only page-level
 * loading style in the app.
 */
export default function Loading() {
  return <BrandLoader />;
}
