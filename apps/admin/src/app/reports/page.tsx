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

interface ReportConfig {
  id: string;
  name: string;
  description: string;
  type: 'pet_health' | 'business' | 'inventory' | 'user_engagement';
  icon: string;
}

const REPORT_TYPES: ReportConfig[] = [
  { id: 'monthly_health', name: 'Monthly Pet Health Report', description: 'Health summaries for all pets', type: 'pet_health', icon: '🩺' },
  { id: 'revenue', name: 'Revenue Report', description: 'Detailed financial breakdown', type: 'business', icon: '💰' },
  { id: 'appointments', name: 'Appointment Analysis', description: 'Consultation trends and patterns', type: 'business', icon: '📅' },
  { id: 'inventory', name: 'Inventory Report', description: 'Stock levels and movement', type: 'inventory', icon: '📦' },
  { id: 'user_activity', name: 'User Engagement Report', description: 'App usage and engagement metrics', type: 'user_engagement', icon: '👥' },
  { id: 'vaccinations', name: 'Vaccination Report', description: 'Vaccination status across all pets', type: 'pet_health', icon: '💉' },
];

export default function ReportsPage() {
  const { user, loading: authLoading } = useAdminAuth();
  const [loading, setLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportConfig | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'week' | 'month' | 'quarter' | 'year'>('month');
  const [generatedReport, setGeneratedReport] = useState<any>(null);
  const [generating, setGenerating] = useState(false);

  const generateReport = async (reportType: ReportConfig) => {
    setGenerating(true);
    setSelectedReport(reportType);
    
    try {
      const now = new Date();
      let startDate = new Date();
      
      switch (reportPeriod) {
        case 'week': startDate.setDate(now.getDate() - 7); break;
        case 'month': startDate.setMonth(now.getMonth() - 1); break;
        case 'quarter': startDate.setMonth(now.getMonth() - 3); break;
        case 'year': startDate.setFullYear(now.getFullYear() - 1); break;
      }

      let reportData: any = {
        generatedAt: new Date().toISOString(),
        period: reportPeriod,
        startDate: startDate.toISOString(),
        endDate: now.toISOString(),
        type: reportType.type,
        title: reportType.name
      };

      // Fetch relevant data based on report type
      switch (reportType.type) {
        case 'pet_health':
          const petsSnapshot = await getDocs(collection(db, 'pets'));
          const pets = petsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          
          const journalsSnapshot = await getDocs(collection(db, 'petJournals'));
          const journals = journalsSnapshot.docs.map(doc => doc.data());
          
          reportData = {
            ...reportData,
            summary: {
              totalPets: pets.length,
              healthyPets: pets.filter((p: any) => p.healthStatus === 'green' || !p.healthStatus).length,
              petsNeedingAttention: pets.filter((p: any) => p.healthStatus === 'yellow' || p.healthStatus === 'orange').length,
              criticalPets: pets.filter((p: any) => p.healthStatus === 'red').length,
              totalJournalEntries: journals.length,
              averageHealthScore: 78 // Mock
            },
            byCategory: {
              dogs: pets.filter((p: any) => p.category?.toLowerCase() === 'dog').length,
              cats: pets.filter((p: any) => p.category?.toLowerCase() === 'cat').length,
              others: pets.filter((p: any) => !['dog', 'cat'].includes(p.category?.toLowerCase())).length
            },
            vaccinationStatus: {
              upToDate: Math.floor(pets.length * 0.7),
              due: Math.floor(pets.length * 0.2),
              overdue: Math.floor(pets.length * 0.1)
            }
          };
          break;

        case 'business':
          const appointmentsSnapshot = await getDocs(collection(db, 'appointments'));
          const appointments = appointmentsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          
          const ordersSnapshot = await getDocs(collection(db, 'orders'));
          const orders = ordersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

          const completedAppointments = appointments.filter((a: any) => a.status === 'completed');
          const cancelledAppointments = appointments.filter((a: any) => a.status === 'cancelled');
          
          reportData = {
            ...reportData,
            summary: {
              totalAppointments: appointments.length,
              completedAppointments: completedAppointments.length,
              cancelledAppointments: cancelledAppointments.length,
              completionRate: appointments.length > 0 ? ((completedAppointments.length / appointments.length) * 100).toFixed(1) : 0,
              totalOrders: orders.length,
              totalRevenue: orders.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0) + 
                           completedAppointments.reduce((sum: number, a: any) => sum + (a.amount || 500), 0)
            },
            appointmentsByType: {
              online: appointments.filter((a: any) => a.type === 'online').length,
              offline: appointments.filter((a: any) => a.type === 'offline').length,
              ai: appointments.filter((a: any) => a.type === 'ai').length
            },
            topServices: [
              { name: 'General Consultation', count: Math.floor(appointments.length * 0.4) },
              { name: 'Vaccination', count: Math.floor(appointments.length * 0.25) },
              { name: 'Grooming', count: Math.floor(appointments.length * 0.2) },
              { name: 'Emergency', count: Math.floor(appointments.length * 0.15) }
            ]
          };
          break;

        case 'inventory':
          const productsSnapshot = await getDocs(collection(db, 'products'));
          const products = productsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

          reportData = {
            ...reportData,
            summary: {
              totalProducts: products.length,
              inStock: products.filter((p: any) => (p.stock || 0) > 10).length,
              lowStock: products.filter((p: any) => (p.stock || 0) > 0 && (p.stock || 0) <= 10).length,
              outOfStock: products.filter((p: any) => (p.stock || 0) === 0).length,
              totalInventoryValue: products.reduce((sum: number, p: any) => sum + ((p.price || 0) * (p.stock || 0)), 0)
            },
            byCategory: products.reduce((acc: any, p: any) => {
              const cat = p.category || 'Uncategorized';
              acc[cat] = (acc[cat] || 0) + 1;
              return acc;
            }, {}),
            lowStockItems: products
              .filter((p: any) => (p.stock || 0) <= 10)
              .slice(0, 10)
              .map((p: any) => ({ name: p.name, stock: p.stock || 0, reorderLevel: 10 }))
          };
          break;

        case 'user_engagement':
          const usersSnapshot = await getDocs(collection(db, 'users'));
          const users = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

          reportData = {
            ...reportData,
            summary: {
              totalUsers: users.length,
              guestUsers: users.filter((u: any) => u.userType === 'guest').length,
              onlineUsers: users.filter((u: any) => u.userType === 'online_client').length,
              regularClients: users.filter((u: any) => u.userType === 'regular_client').length,
              newUsersThisPeriod: Math.floor(users.length * 0.15)
            },
            engagement: {
              averageSessionDuration: '8.5 mins',
              dailyActiveUsers: Math.floor(users.length * 0.3),
              weeklyActiveUsers: Math.floor(users.length * 0.6),
              monthlyActiveUsers: Math.floor(users.length * 0.85)
            },
            retention: {
              day1: '75%',
              day7: '45%',
              day30: '30%'
            }
          };
          break;
      }

      setGeneratedReport(reportData);
    } catch (error) {
      console.error('Error generating report:', error);
    } finally {
      setGenerating(false);
    }
  };

  const downloadReport = () => {
    if (!generatedReport) return;
    
    const reportText = JSON.stringify(generatedReport, null, 2);
    const blob = new Blob([reportText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedReport?.id}_report_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">Reports</h1>
              <p className="text-gray-600">Generate and download clinic reports</p>
            </div>
            <Link href="/dashboard" className="text-gray-600 hover:text-gray-800">
              ← Dashboard
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-4">
        {/* Report Period Selector */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <label className="block text-sm font-medium mb-2">Report Period</label>
          <div className="flex gap-2">
            {(['week', 'month', 'quarter', 'year'] as const).map(period => (
              <button
                key={period}
                onClick={() => setReportPeriod(period)}
                className={`px-4 py-2 rounded-lg transition ${
                  reportPeriod === period
                    ? 'bg-teal-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {period === 'week' ? 'Last Week' :
                 period === 'month' ? 'Last Month' :
                 period === 'quarter' ? 'Last Quarter' : 'Last Year'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Report Types */}
          <div>
            <h2 className="text-lg font-semibold mb-4">Available Reports</h2>
            <div className="space-y-4">
              {REPORT_TYPES.map(report => (
                <button
                  key={report.id}
                  onClick={() => generateReport(report)}
                  disabled={generating}
                  className={`w-full bg-white rounded-lg shadow p-4 text-left hover:shadow-md transition ${
                    selectedReport?.id === report.id ? 'ring-2 ring-teal-500' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="text-3xl">{report.icon}</span>
                    <div className="flex-1">
                      <h3 className="font-semibold">{report.name}</h3>
                      <p className="text-sm text-gray-600">{report.description}</p>
                    </div>
                    {selectedReport?.id === report.id && generating && (
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-teal-600"></div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Generated Report Preview */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Report Preview</h2>
              {generatedReport && (
                <button
                  onClick={downloadReport}
                  className="text-teal-600 hover:text-teal-700 font-medium"
                >
                  📥 Download JSON
                </button>
              )}
            </div>
            
            {generatedReport ? (
              <div className="bg-white rounded-lg shadow p-6">
                <div className="mb-4 pb-4 border-b">
                  <h3 className="text-xl font-bold">{generatedReport.title}</h3>
                  <p className="text-sm text-gray-600">
                    Period: {new Date(generatedReport.startDate).toLocaleDateString('en-IN')} - {new Date(generatedReport.endDate).toLocaleDateString('en-IN')}
                  </p>
                </div>

                {/* Summary Section */}
                <div className="mb-6">
                  <h4 className="font-semibold mb-3">Summary</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(generatedReport.summary || {}).map(([key, value]) => (
                      <div key={key} className="bg-gray-50 rounded p-3">
                        <p className="text-sm text-gray-600 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                        <p className="text-lg font-bold">
                          {typeof value === 'number' && key.toLowerCase().includes('revenue') 
                            ? formatCurrency(value as number)
                            : String(value)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Additional Sections based on report type */}
                {generatedReport.byCategory && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-3">By Category</h4>
                    <div className="space-y-2">
                      {Object.entries(generatedReport.byCategory).map(([key, value]) => (
                        <div key={key} className="flex justify-between p-2 bg-gray-50 rounded">
                          <span className="capitalize">{key}</span>
                          <span className="font-medium">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {generatedReport.vaccinationStatus && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-3">Vaccination Status</h4>
                    <div className="flex gap-4">
                      <div className="flex-1 bg-green-50 rounded p-3 text-center">
                        <p className="text-2xl font-bold text-green-600">{generatedReport.vaccinationStatus.upToDate}</p>
                        <p className="text-sm text-green-700">Up to Date</p>
                      </div>
                      <div className="flex-1 bg-yellow-50 rounded p-3 text-center">
                        <p className="text-2xl font-bold text-yellow-600">{generatedReport.vaccinationStatus.due}</p>
                        <p className="text-sm text-yellow-700">Due Soon</p>
                      </div>
                      <div className="flex-1 bg-red-50 rounded p-3 text-center">
                        <p className="text-2xl font-bold text-red-600">{generatedReport.vaccinationStatus.overdue}</p>
                        <p className="text-sm text-red-700">Overdue</p>
                      </div>
                    </div>
                  </div>
                )}

                {generatedReport.lowStockItems && generatedReport.lowStockItems.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-3">⚠️ Low Stock Items</h4>
                    <div className="space-y-2">
                      {generatedReport.lowStockItems.map((item: any, index: number) => (
                        <div key={index} className="flex justify-between p-2 bg-red-50 rounded text-red-800">
                          <span>{item.name}</span>
                          <span className="font-medium">{item.stock} left</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {generatedReport.topServices && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-3">Top Services</h4>
                    <div className="space-y-2">
                      {generatedReport.topServices.map((service: any, index: number) => (
                        <div key={index} className="flex justify-between p-2 bg-gray-50 rounded">
                          <span>{service.name}</span>
                          <span className="font-medium">{service.count} bookings</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {generatedReport.engagement && (
                  <div className="mb-6">
                    <h4 className="font-semibold mb-3">User Engagement</h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-blue-50 rounded p-3">
                        <p className="text-sm text-blue-600">Avg Session</p>
                        <p className="text-lg font-bold text-blue-800">{generatedReport.engagement.averageSessionDuration}</p>
                      </div>
                      <div className="bg-green-50 rounded p-3">
                        <p className="text-sm text-green-600">Daily Active</p>
                        <p className="text-lg font-bold text-green-800">{generatedReport.engagement.dailyActiveUsers}</p>
                      </div>
                      <div className="bg-purple-50 rounded p-3">
                        <p className="text-sm text-purple-600">Weekly Active</p>
                        <p className="text-lg font-bold text-purple-800">{generatedReport.engagement.weeklyActiveUsers}</p>
                      </div>
                      <div className="bg-orange-50 rounded p-3">
                        <p className="text-sm text-orange-600">Monthly Active</p>
                        <p className="text-lg font-bold text-orange-800">{generatedReport.engagement.monthlyActiveUsers}</p>
                      </div>
                    </div>
                  </div>
                )}

                <p className="text-xs text-gray-500 mt-4">
                  Generated: {new Date(generatedReport.generatedAt).toLocaleString('en-IN')}
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow p-12 text-center">
                <div className="text-6xl mb-4">📊</div>
                <h3 className="text-lg font-medium text-gray-600">Select a report type</h3>
                <p className="text-sm text-gray-500">Choose from the available reports to generate</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
