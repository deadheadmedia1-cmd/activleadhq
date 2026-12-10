import { PublicLeadForm } from "@/components/auth/account-forms";

export default async function PublicFormPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <PublicLeadForm publicId={publicId} />;
}
