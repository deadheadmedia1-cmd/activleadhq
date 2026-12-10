import { Suspense } from "react";
import { VerifyForm } from "@/components/auth/account-forms";

export default function VerifyPage() {
  return (
    <Suspense fallback={<p className="boot">Loading.</p>}>
      <VerifyForm />
    </Suspense>
  );
}
