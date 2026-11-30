import { SampleDate } from "@/components/SampleDate";
import { SAMPLE } from "@/lib/sample";

export const metadata = {
  title: "A sample dry run",
  description: "Watch two clones go on a first date, and read what the two people get afterwards.",
};

// Open to everyone, signed in or not: it is one saved date between two made-up students.
export default function SamplePage() {
  return <SampleDate sample={SAMPLE} />;
}
