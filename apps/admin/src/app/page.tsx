"use client";

import { useState } from "react";
import Link from "next/link";
import { useAdminAuth } from "@pet-clinic/firebase";

export default function AdminHome() {
  const { isAuthenticated, isLoading, login, logout, admin } = useAdminAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage onLogin={login} />;
  }

  return <Dashboard admin={admin} onLogout={logout} />;
}

function LoginPage({ onLogin }: { onLogin: (email: string, password: string) => Promise<boolean> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const success = await onLogin(email, password);
    
    if (!success) {
      setError("Invalid credentials. Please try again.");
    }
    
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-4xl mb-4">🐾</div>
          <h1 className="text-2xl font-bold text-gray-900">S.S Pet Clinic</h1>
          <p className="text-gray-500">Admin Dashboard</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              placeholder="admin@sspetclinic.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
              placeholder="••••••••"
              required
            />
          </div>

          {error && (
            <p className="text-red-600 text-sm">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div className="mt-4 p-3 bg-gray-50 rounded-lg">
          <p className="text-xs text-gray-500 mb-2">Available test accounts:</p>
          <div className="text-xs text-gray-600 space-y-1">
            <p><strong>Super Admin:</strong> admin@sspetclinic.com / admin123</p>
            <p><strong>Doctor:</strong> doctor@sspetclinic.com / doctor123</p>
            <p><strong>Staff:</strong> staff@sspetclinic.com / staff123</p>
          </div>
        </div>

        <p className="text-xs text-gray-400 text-center mt-6">
          Admin access only. Contact support if you need access.
        </p>
      </div>
    </div>
  );
}

import type { AdminUser } from "@pet-clinic/types";

function Dashboard({ admin, onLogout }: { admin: AdminUser | null; onLogout: () => void }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const menuItems = [
    { icon: "📊", label: "Dashboard", href: "/" },
    { icon: "👥", label: "Users", href: "/users" },
    { icon: "🐾", label: "Pets", href: "/pets" },
    { icon: "📅", label: "Appointments", href: "/appointments" },
    { icon: "📖", label: "Pet Journals", href: "/journals" },
    { icon: "💬", label: "AI Consultations", href: "/ai-consultations" },
    { icon: "🛒", label: "Store", href: "/store" },
    { icon: "📦", label: "Inventory", href: "/inventory" },
    { icon: "📋", label: "Orders", href: "/orders" },
    { icon: "👥", label: "Community", href: "/community" },
    { icon: "👨‍⚕️", label: "Staff", href: "/staff" },
    { icon: "💰", label: "Analytics", href: "/analytics" },
    { icon: "📊", label: "Reports", href: "/reports" },
    { icon: "⚙️", label: "Settings", href: "/settings" },
  ];

  const stats = [
    { label: "Total Users", value: "1,234", trend: "+12%", up: true },
    { label: "Active Pets", value: "2,456", trend: "+8%", up: true },
    { label: "Today's Appointments", value: "24", trend: "-2", up: false },
    { label: "Pending Orders", value: "18", trend: "+5", up: true },
  ];

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className={`sidebar fixed top-0 left-0 h-full bg-gray-900 text-white z-40 ${sidebarOpen ? 'open' : ''}`}>
        <div className="p-4 border-b border-gray-800">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🐾</span>
            <div>
              <h1 className="font-bold">S.S Pet Clinic</h1>
              <p className="text-xs text-gray-400">Admin Panel</p>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-1">
          {menuItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-gray-800 transition"
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        {/* Logout button at bottom */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-800">
          <button
            onClick={onLogout}
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg hover:bg-red-600 transition w-full text-left"
          >
            <span>🚪</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content p-6">
        {/* Header */}
        <header className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-500">Welcome back, {admin?.name || 'Admin'}</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
              {admin?.role?.replace('_', ' ').toUpperCase()}
            </span>
            <button className="p-2 hover:bg-gray-200 rounded-lg">🔔</button>
            <button className="p-2 hover:bg-gray-200 rounded-lg">🔍</button>
            <div className="w-10 h-10 bg-primary rounded-full flex items-center justify-center text-white font-medium">
              {admin?.name?.charAt(0) || 'A'}
            </div>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat, index) => (
            <div key={index} className="stat-card">
              <span className="value">{stat.value}</span>
              <span className="label">{stat.label}</span>
              <span className={`trend ${stat.up ? 'up' : 'down'}`}>
                {stat.up ? '↑' : '↓'} {stat.trend}
              </span>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="dashboard-card">
            <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              <ActionButton icon="👤" label="Add User" />
              <ActionButton icon="🐾" label="Add Pet" />
              <ActionButton icon="📅" label="New Appointment" />
              <ActionButton icon="📦" label="Add Product" />
            </div>
          </div>

          <div className="dashboard-card">
            <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
            <div className="space-y-3">
              <ActivityItem
                icon="👤"
                text="New user registered: John Doe"
                time="2 min ago"
              />
              <ActivityItem
                icon="📅"
                text="Appointment completed for Max (Dog)"
                time="15 min ago"
              />
              <ActivityItem
                icon="🛒"
                text="Order #SS123 dispatched"
                time="1 hour ago"
              />
              <ActivityItem
                icon="💬"
                text="AI consultation escalated to human"
                time="2 hours ago"
              />
            </div>
          </div>
        </div>

        {/* Today's Appointments */}
        <div className="dashboard-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Today's Appointments</h2>
            <Link href="/appointments" className="text-primary text-sm hover:underline">
              View All →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Pet</th>
                  <th>Owner</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>10:00 AM</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span>🐕</span>
                      <span>Max</span>
                    </div>
                  </td>
                  <td>John Doe</td>
                  <td>Online Video</td>
                  <td>
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">
                      Confirmed
                    </span>
                  </td>
                  <td>
                    <button className="text-primary hover:underline text-sm">
                      Start Call
                    </button>
                  </td>
                </tr>
                <tr>
                  <td>11:30 AM</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span>🐈</span>
                      <span>Whiskers</span>
                    </div>
                  </td>
                  <td>Jane Smith</td>
                  <td>Walk-in</td>
                  <td>
                    <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs">
                      Waiting
                    </span>
                  </td>
                  <td>
                    <button className="text-primary hover:underline text-sm">
                      Check In
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

function ActionButton({ icon, label }: { icon: string; label: string }) {
  return (
    <button className="flex items-center gap-2 px-4 py-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition">
      <span className="text-xl">{icon}</span>
      <span className="text-sm font-medium">{label}</span>
    </button>
  );
}

function ActivityItem({ icon, text, time }: { icon: string; text: string; time: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-lg">{icon}</span>
      <div className="flex-1">
        <p className="text-sm text-gray-700">{text}</p>
        <p className="text-xs text-gray-400">{time}</p>
      </div>
    </div>
  );
}
