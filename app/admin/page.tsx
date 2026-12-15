import AdminDashboard from "./AdminDashboard";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  const requireAuth = Boolean(process.env.ADMIN_TOKEN?.trim());
  return <AdminDashboard requireAuth={requireAuth} />;
}
