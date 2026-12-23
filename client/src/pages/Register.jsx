import { useEffect } from "react";
import RegisterForm from "../features/auth/components/RegisterForm";

export default function Register() {
  useEffect(() => {
    document.title = "Create account | Bloodline";
    return () => { document.title = "Bloodline | Blood Management System"; };
  }, []);

  return <RegisterForm />;
}
