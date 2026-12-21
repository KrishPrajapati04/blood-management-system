import { useEffect } from "react";
import LoginForm from "../features/auth/components/LoginForm";

export default function Login() {
  useEffect(() => {
    document.title = "Sign in | Bloodline";
    return () => { document.title = "Bloodline | Blood Management System"; };
  }, []);
  return <LoginForm />;
}
