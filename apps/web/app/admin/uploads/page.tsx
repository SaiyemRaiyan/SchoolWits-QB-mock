import { UploadClient } from "./upload-client";

export const metadata = { title: "Uploads · Admin", robots: { index: false, follow: false } };

export default function UploadsPage() {
  return <UploadClient />;
}
