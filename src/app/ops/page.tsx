import { redirect } from "next/navigation";

// Everyone on the team uses the same Admin Dashboard now.
export default function OpsRedirect() {
  redirect("/admin");
}
