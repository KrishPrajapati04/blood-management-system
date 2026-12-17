import { Route, Routes } from "react-router";

import Home from "../pages/Home.jsx";
import NotFound from "../pages/NotFound.jsx";
import ScheduleDonation from "../pages/ScheduleDonation.jsx";
import MyAppointments from "../pages/MyAppointments.jsx";
import ManageAppointments from "../pages/ManageAppointments.jsx";
import Login from "../features/auth/pages/Login.jsx";
import Register from "../features/auth/pages/Register.jsx";
import UserDashboard from "../features/dashboard/pages/UserDashboard.jsx";
import AdminDashboard from "../features/dashboard/pages/AdminDashboard.jsx";
import BloodStock from "../features/inventory/pages/BloodStock.jsx";
import ManageStock from "../features/inventory/pages/ManageStock.jsx";
import RequestBlood from "../features/requests/pages/RequestBlood.jsx";
import MyRequests from "../features/requests/pages/MyRequests.jsx";
import ManageRequests from "../features/requests/pages/ManageRequests.jsx";
import Notifications from "../features/notifications/pages/Notifications.jsx";
import Profile from "../features/profile/pages/Profile.jsx";
import ManageUsers from "../features/users/pages/ManageUsers.jsx";
import { ROUTE_PATHS } from "./routePaths.js";

function AppRoutes() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path={ROUTE_PATHS.HOME} element={<Home />} />
      <Route path={ROUTE_PATHS.LOGIN} element={<Login />} />
      <Route path={ROUTE_PATHS.REGISTER} element={<Register />} />

      {/* Existing user routes; no route guards were configured previously. */}
      <Route path={ROUTE_PATHS.USER_DASHBOARD} element={<UserDashboard />} />
      <Route path={ROUTE_PATHS.BLOOD_STOCK} element={<BloodStock />} />
      <Route path={ROUTE_PATHS.REQUEST_BLOOD} element={<RequestBlood />} />
      <Route path={ROUTE_PATHS.MY_REQUESTS} element={<MyRequests />} />
      <Route path={ROUTE_PATHS.NOTIFICATIONS} element={<Notifications />} />
      <Route path={ROUTE_PATHS.PROFILE} element={<Profile />} />

      {/* Appointment routes are retained. */}
      <Route path={ROUTE_PATHS.SCHEDULE_DONATION} element={<ScheduleDonation />} />
      <Route path={ROUTE_PATHS.MY_APPOINTMENTS} element={<MyAppointments />} />
      <Route path={ROUTE_PATHS.ADMIN_APPOINTMENTS} element={<ManageAppointments />} />

      {/* Existing admin route URLs; no frontend guards were configured previously. */}
      <Route path={ROUTE_PATHS.ADMIN_DASHBOARD} element={<AdminDashboard />} />
      <Route path={ROUTE_PATHS.ADMIN_STOCKS} element={<ManageStock />} />
      <Route path={ROUTE_PATHS.ADMIN_REQUESTS} element={<ManageRequests />} />
      <Route path={ROUTE_PATHS.ADMIN_USERS} element={<ManageUsers />} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default AppRoutes;
