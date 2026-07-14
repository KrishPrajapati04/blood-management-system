import { Route, Routes } from "react-router";
import { ToastContainer } from "react-toastify";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import UserDashboard from "./pages/UserDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import BloodStock from "./pages/BloodStock";
import RequestBlood from "./pages/RequestBlood";
import MyRequests from "./pages/MyRequests";
import ScheduleDonation from "./pages/ScheduleDonation";
import MyAppointments from "./pages/MyAppointments";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import ManageStock from "./pages/ManageStock";
import ManageRequests from "./pages/ManageRequests";
import ManageAppointments from "./pages/ManageAppointments";
import ManageUsers from "./pages/ManageUsers";
import NotFound from "./pages/NotFound";

function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/dashboard" element={<UserDashboard />} />
        <Route path="/blood-stock" element={<BloodStock />} />
        <Route path="/request-blood" element={<RequestBlood />} />
        <Route path="/my-requests" element={<MyRequests />} />
        <Route path="/schedule-donation" element={<ScheduleDonation />} />
        <Route path="/my-appointments" element={<MyAppointments />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />

        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/stocks" element={<ManageStock />} />
        <Route path="/admin/requests" element={<ManageRequests />} />
        <Route
          path="/admin/appointments"
          element={<ManageAppointments />}
        />
        <Route path="/admin/users" element={<ManageUsers />} />

        <Route path="*" element={<NotFound />} />
      </Routes>

      <ToastContainer position="top-right" autoClose={3000} />
    </>
  );
}

export default App;