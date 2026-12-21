import { useAuth } from "../context/useAuth";

export default function Profile() {
  const { user, logout } = useAuth();
  return (
    <main className="container py-5">
      <h1>Profile</h1>
      <p>{user.name}</p>
      <button className="btn btn-outline-secondary" onClick={logout}>Sign out</button>
    </main>
  );
}
