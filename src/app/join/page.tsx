import { Suspense } from "react";
import { JoinForm } from "@/components/auth/account-forms";

export default function JoinPage() {
  return (
    <Suspense fallback={<p className="boot">Loading.</p>}>
      <JoinForm />
    </Suspense>
  );
}
