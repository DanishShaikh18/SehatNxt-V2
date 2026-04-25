import Sidebar from './Sidebar';
import TopBar from './TopBar';
import BottomNav from '@/components/common/BottomNav';
import MobileDoctorHeader from '@/components/common/MobileDoctorHeader';
import { DashboardSearchProvider } from '@/context/DashboardSearchContext';
import { QueueManagementCacheProvider } from '@/context/QueueManagementCacheContext';

export default function DashboardShell({ children }) {
  return (
    <QueueManagementCacheProvider>
    <DashboardSearchProvider>
      <div className="flex min-h-screen flex-col bg-white pb-16 font-jakarta text-[#0f172a] md:flex-row md:pb-0">
      <div className="fixed inset-y-0 z-50 hidden w-72 border-r-0 bg-white md:block">
        <Sidebar />
      </div>

      <BottomNav />

      <div className="flex min-h-screen w-full flex-1 flex-col transition-all duration-300 md:pl-72">
        <div className="hidden md:block">
          <TopBar />
        </div>

        <MobileDoctorHeader />

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 bg-[#F9FAFB] p-4 md:p-8">{children}</main>
      </div>
      </div>
    </DashboardSearchProvider>
    </QueueManagementCacheProvider>
  );
}
