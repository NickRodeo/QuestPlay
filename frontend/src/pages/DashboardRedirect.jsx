import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function DashboardRedirect() {
  const { user } = useAuth();

  if (user?.role === "PELANGGAN") {
    return <Navigate to="/member" replace />;
  }

  if (user?.role === "PEGAWAI") {
    return <Navigate to="/kasir" replace />;
  }

  if (user?.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  return <Navigate to="/board" replace />;
}
