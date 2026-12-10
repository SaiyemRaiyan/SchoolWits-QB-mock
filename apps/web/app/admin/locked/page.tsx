import { LockedClient } from "./locked-client";

export const metadata = { title: "Locked content · Admin", robots: { index: false, follow: false } };

export default function LockedPage() {
  return <LockedClient />;
}
