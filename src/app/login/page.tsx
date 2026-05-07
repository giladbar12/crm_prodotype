import { getSession } from "@/server/auth";
import { redirect } from "next/navigation";
import LoginClient from "./LoginClient";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/");
  return <LoginClient />;
}
