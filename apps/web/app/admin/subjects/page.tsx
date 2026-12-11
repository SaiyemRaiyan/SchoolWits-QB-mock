import { SubjectsClient } from "./subjects-client";

export const metadata = { title: "Subjects · Admin", robots: { index: false, follow: false } };

export default function SubjectsPage() {
  return <SubjectsClient />;
}
