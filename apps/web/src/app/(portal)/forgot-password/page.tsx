import type { Metadata } from "next";
import { PortalForgotPassword } from "@/features/portal/AuthPages";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return <PortalForgotPassword />;
}
