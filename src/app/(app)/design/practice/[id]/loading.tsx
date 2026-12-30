import { toDesigns } from "@/components/practice/back";
import { SectionLoading } from "@/components/section-loading";

export default function Loading() {
  return <SectionLoading section="design" back={toDesigns} />;
}
