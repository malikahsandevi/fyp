import BrandLoader from "@/components/BrandLoader";

/**
 * Route loading state: the branded loader — the same custom loading the
 * root route uses, so every page wait in the app looks identical.
 */
export default function Loading() {
  return <BrandLoader />;
}
