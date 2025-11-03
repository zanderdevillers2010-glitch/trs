import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, TrendingUp, Briefcase, FileText, AlertCircle } from 'lucide-react';
import { useAccountStore } from '../store/accountStore';

export function Layout() {
  const location = useLocation();
  const { account } = useAccountStore();

  const navigation = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Trading', href: '/trading', icon: TrendingUp },
    { name: 'Positions', href: '/positions', icon: Briefcase },
    { name: 'Orders', href: '/orders', icon: FileText },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800">
        <div className="px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <h1 className="text-xl font-bold text-primary-400">Trading Simulator</h1>
            <nav className="flex gap-1">
              {navigation.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-primary-600 text-white'
                        : 'text-gray-400 hover:text-white hover:bg-gray-800'
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Account Info */}
          <div className="flex items-center gap-6">
            {account && (
              <>
                <div className="text-right">
                  <div className="text-xs text-gray-500">Equity</div>
                  <div className="text-lg font-semibold text-white">
                    ${account.equity.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-gray-500">Buying Power</div>
                  <div className="text-lg font-semibold text-white">
                    ${account.buyingPower.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                {account.lockedOut && (
                  <div className="flex items-center gap-2 px-3 py-1 bg-danger-600/20 border border-danger-600 rounded-lg">
                    <AlertCircle size={16} className="text-danger-500" />
                    <span className="text-sm text-danger-500">Account Locked</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </header>

      {/* Simulation Warning Banner */}
      <div className="bg-yellow-600/20 border-b border-yellow-600/50 px-4 py-2">
        <p className="text-center text-sm text-yellow-500">
          ⚠️ <strong>SIMULATION ONLY</strong> - This is a paper trading platform for educational purposes. No real money is involved.
        </p>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
