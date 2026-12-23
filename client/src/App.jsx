import ProtectedRoute from "./components/ProtectedRoute";
import { Route, Routes } from "react-router";
import { ToastContainer } from "react-toastify";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import UserDashboard from "./pages/UserDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import RequestBlood from "./pages/RequestBlood";
import MyRequests from "./pages/MyRequests";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import ManageStock from "./pages/ManageStock";
import ManageRequests from "./pages/ManageRequests";
import ManageUsers from "./pages/ManageUsers";
import NotFound from "./pages/NotFound";
import AuthLayout from "./layouts/AuthLayout";
import ApplicationLayout from "./layouts/ApplicationLayout";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route element={<ProtectedRoute guestOnly />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<ApplicationLayout />}>
            <Route element={<ProtectedRoute role="user" />}>
              <Route path="/dashboard" element={<UserDashboard />} />
              <Route path="/request-blood" element={<RequestBlood />} />
              <Route path="/my-requests" element={<MyRequests />} />
            </Route>
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route element={<ProtectedRoute role="admin" />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/stocks" element={<ManageStock />} />
              <Route path="/admin/requests" element={<ManageRequests />} />
              <Route path="/admin/users" element={<ManageUsers />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>

      <ToastContainer position="top-right" autoClose={3000} />
    </>
  );
}

export default App;
