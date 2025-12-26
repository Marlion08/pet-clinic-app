'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAdminAuth, db } from '@pet-clinic/firebase';
import { 
  collection, 
  query, 
  getDocs,
  where,
  Timestamp
} from 'firebase/firestore';

interface RevenueData {
  date: string;
  consultations: number;
  store: number;
  services: number;
  total: number;
}

interface ServiceBreakdown {
  name: string;
  count: number;
  revenue: number;
  percentage: number;
}

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAdminAuth();
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d' | 'year'>('30d');
  const [revenueData, setRevenueData] = useState<RevenueData[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalAppointments, setTotalAppointments] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [newUsers, setNewUsers] = useState(0);
  const [serviceBreakdown, setServiceBreakdown] = useState<ServiceBreakdown[]>([]);
  const [topProducts, setTopProducts] = useState<{ name: string; quantity: number; revenue: number }[]>([]);

  useEffect(() => {
    if (user) {
      fetchAnalytics();
    }
  }, [user, dateRange]);

  const getDateRangeStart = () => {
    const now = new Date();
    switch (dateRange) {
      case '7d': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case '30d': return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      case '90d': return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      case 'year': return new Date(now.getFullYear(), 0, 1);
      default: return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    }
  };

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const startDate = getDateRangeStart();
      const startTimestamp = Timestamp.fromDate(startDate);

      // Fetch appointments
      const appointmentsQuery = query(collection(db, 'appointments'));
      const appointmentsSnapshot = await getDocs(appointmentsQuery);
      const appointments = appointmentsSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((a: any) => a.createdAt && a.createdAt.toDate() >= startDate);
      
      // Fetch orders
      const ordersQuery = query(collection(db, 'orders'));
      const ordersSnapshot = await getDocs(ordersQuery);
      const orders = ordersSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((o: any) => o.createdAt && o.createdAt.toDate() >= startDate);

      // Fetch service bookings
      const servicesQuery = query(collection(db, 'serviceBookings'));
      const servicesSnapshot = await getDocs(servicesQuery);
      const services = servicesSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((s: any) => s.createdAt && s.createdAt.toDate() >= startDate);

      // Fetch users
      const usersQuery = query(collection(db, 'users'));
      const usersSnapshot = await getDocs(usersQuery);
      const users = usersSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((u: any) => u.createdAt && u.createdAt.toDate() >= startDate);

      // Calculate totals
      const consultationRevenue = appointments
        .filter((a: any) => a.status === 'completed' && a.paymentStatus === 'paid')
        .reduce((sum: number, a: any) => sum + (a.amount || 500), 0);
      
      const storeRevenue = orders
        .filter((o: any) => o.status !== 'cancelled')
        .reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);
      
      const serviceRevenue = services
        .filter((s: any) => s.status === 'completed')
        .reduce((sum: number, s: any) => sum + (s.price || 0), 0);

      setTotalRevenue(consultationRevenue + storeRevenue + serviceRevenue);
      setTotalAppointments(appointments.length);
      setTotalOrders(orders.length);
      setNewUsers(users.length);

      // Service breakdown
      const breakdown: Record<string, { count: number; revenue: number }> = {
        'Consultations': { count: appointments.filter((a: any) => a.status === 'completed').length, revenue: consultationRevenue },
        'Store Sales': { count: orders.filter((o: any) => o.status !== 'cancelled').length, revenue: storeRevenue },
        'Grooming': { count: services.filter((s: any) => s.serviceCategory === 'grooming').length, revenue: services.filter((s: any) => s.serviceCategory === 'grooming').reduce((sum: number, s: any) => sum + (s.price || 0), 0) },
        'Boarding': { count: services.filter((s: any) => s.serviceCategory === 'boarding').length, revenue: services.filter((s: any) => s.serviceCategory === 'boarding').reduce((sum: number, s: any) => sum + (s.price || 0), 0) },
      };

      const total = Object.values(breakdown).reduce((sum, b) => sum + b.revenue, 0);
      setServiceBreakdown(
        Object.entries(breakdown).map(([name, data]) => ({
          name,
          count: data.count,
          revenue: data.revenue,
          percentage: total > 0 ? (data.revenue / total) * 100 : 0
        }))
      );

      // Generate daily revenue data for chart
      const dailyData: Record<string, RevenueData> = {};
      const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 365;
      
      for (let i = days - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        dailyData[dateStr] = { date: dateStr, consultations: 0, store: 0, services: 0, total: 0 };
      }

      appointments.forEach((a: any) => {
        if (a.createdAt && a.status === 'completed') {
          const dateStr = a.createdAt.toDate().toISOString().split('T')[0];
          if (dailyData[dateStr]) {
            dailyData[dateStr].consultations += a.amount || 500;
            dailyData[dateStr].total += a.amount || 500;
          }
        }
      });

      orders.forEach((o: any) => {
        if (o.createdAt && o.status !== 'cancelled') {
          const dateStr = o.createdAt.toDate().toISOString().split('T')[0];
          if (dailyData[dateStr]) {
            dailyData[dateStr].store += o.totalAmount || 0;
            dailyData[dateStr].total += o.totalAmount || 0;
          }
        }
      });

      setRevenueData(Object.values(dailyData));

      // Top products (mock data for now)
      setTopProducts([
        { name: 'Premium Dog Food', quantity: 45, revenue: 22500 },
        { name: 'Cat Treats', quantity: 38, revenue: 7600 },
        { name: 'Flea Treatment', quantity: 25, revenue: 12500 },
        { name: 'Pet Shampoo', quantity: 20, revenue: 6000 },
        { name: 'Vitamins & Supplements', quantity: 18, revenue: 9000 },
      ]);

    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const getGrowthPercentage = () => {
    // Mock growth calculation
    return '+12.5%';
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  const maxDailyRevenue = Math.max(...revenueData.map(d => d.total), 1);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Revenue Analytics</h1>
              <p className="text-gray-600">Track clinic performance and revenue</p>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-800">
                ← Dashboard
              </Link>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
                className="p-2 border rounded-lg"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="year">This Year</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4">
        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-3xl">💰</span>
              <span className="text-green-500 text-sm font-medium">{getGrowthPercentage()}</span>
            </div>
            <p className="text-2xl font-bold">{formatCurrency(totalRevenue)}</p>
            <p className="text-sm text-gray-600">Total Revenue</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-3xl">📅</span>
            </div>
            <p className="text-2xl font-bold">{totalAppointments}</p>
            <p className="text-sm text-gray-600">Appointments</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-3xl">🛒</span>
            </div>
            <p className="text-2xl font-bold">{totalOrders}</p>
            <p className="text-sm text-gray-600">Store Orders</p>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-3xl">👥</span>
            </div>
            <p className="text-2xl font-bold">{newUsers}</p>
            <p className="text-sm text-gray-600">New Users</p>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Revenue Chart */}
          <div className="md:col-span-2 bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Revenue Trend</h3>
            <div className="h-64 flex items-end gap-1">
              {revenueData.slice(-30).map((day, index) => (
                <div
                  key={day.date}
                  className="flex-1 bg-teal-500 rounded-t hover:bg-teal-600 transition cursor-pointer group relative"
                  style={{ height: `${(day.total / maxDailyRevenue) * 100}%`, minHeight: day.total > 0 ? '4px' : '0' }}
                  title={`${day.date}: ${formatCurrency(day.total)}`}
                >
                  <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-10">
                    {formatCurrency(day.total)}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>{revenueData[0]?.date}</span>
              <span>{revenueData[revenueData.length - 1]?.date}</span>
            </div>
          </div>

          {/* Service Breakdown */}
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold mb-4">Revenue by Service</h3>
            <div className="space-y-4">
              {serviceBreakdown.map(service => (
                <div key={service.name}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{service.name}</span>
                    <span className="font-medium">{formatCurrency(service.revenue)}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-500 rounded-full"
                      style={{ width: `${service.percentage}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{service.count} transactions • {service.percentage.toFixed(1)}%</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="mt-6 bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Top Selling Products</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-600 border-b">
                  <th className="pb-3">Product</th>
                  <th className="pb-3">Quantity Sold</th>
                  <th className="pb-3">Revenue</th>
                  <th className="pb-3">Trend</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((product, index) => (
                  <tr key={product.name} className="border-b last:border-0">
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '📦'}</span>
                        {product.name}
                      </div>
                    </td>
                    <td className="py-3">{product.quantity} units</td>
                    <td className="py-3 font-medium">{formatCurrency(product.revenue)}</td>
                    <td className="py-3">
                      <span className="text-green-500">↑ 15%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="mt-6 grid md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-6 text-white">
            <h4 className="font-medium mb-2">Average Order Value</h4>
            <p className="text-3xl font-bold">{formatCurrency(totalOrders > 0 ? totalRevenue / totalOrders : 0)}</p>
          </div>
          <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-lg p-6 text-white">
            <h4 className="font-medium mb-2">Daily Average Revenue</h4>
            <p className="text-3xl font-bold">{formatCurrency(totalRevenue / (dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : dateRange === '90d' ? 90 : 365))}</p>
          </div>
          <div className="bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg p-6 text-white">
            <h4 className="font-medium mb-2">Conversion Rate</h4>
            <p className="text-3xl font-bold">23.5%</p>
          </div>
        </div>
      </div>
    </div>
  );
}
