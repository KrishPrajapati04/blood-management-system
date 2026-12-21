import { Navigate, Outlet } from "react-router";
import { useAuth } from "../context/useAuth";
import BrandLogo from "./common/BrandLogo";
import { ROUTES } from "../routes/routePaths";
import styles from "./ProtectedRoute.module.css";

export default function ProtectedRoute({ role, guestOnly = false }) {
  const { user, status, logout, retry } = useAuth();

  if (status !== "guest" && status !== "ready") {
    const message = status === "loading"
      ? "Checking your session…"
      : status === "denied"
        ? "This account does not have access."
        : "Unable to verify your session. Please try again.";

    return (
      <main className={styles.screen}>
        <div className={styles.content}>
          <BrandLogo />
          {status === "loading" && <span className={styles.spinner} aria-hidden="true" />}
          <p role="status">{message}</p>
          {status === "unavailable" && <button className={styles.action} onClick={retry}>Try again</button>}
          {status !== "loading" && <button className={styles.action} onClick={logout}>Sign out</button>}
        </div>
      </main>
    );
  }

  if (!user) return guestOnly ? <Outlet /> : <Navigate replace to={ROUTES.login} />;
  if (guestOnly || (role && role !== user.role)) {
    return <Navigate replace to={user.role === "admin" ? ROUTES.adminDashboard : ROUTES.userDashboard} />;
  }

  return <Outlet key={user.id} />;
}
