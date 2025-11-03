import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, DollarSign, Activity } from 'lucide-react';
import { api } from '../lib/api';
import { useAccountStore } from '../store/accountStore';

export function Dashboard() {
  const { account, setAccount } = useAccountStore();

  // Fetch account stats
  const { data: stats, isLoading } = useQuery({
    queryKey: ['account-stats', account?.id],
    queryFn: () => api.getAccountStats(account!.id),
    enabled: !!account?.id,
    refetchInterval: 5000,
  });

  useEffect(() => {
    // Initialize demo account if none exists
    if (!account) {
      api.createAccount('DEMO-001', 100000).then(setAccount);
    }
  }, [account, setAccount]);

  if (isLoading || !stats) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500">Loading...</div>
      </div>
    );
  }

  const { account: accountData, stats: accountStats, positions } = stats;

  return (
    <div className="p-6 space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Equity"
          value={`$${accountData.equity.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          icon={DollarSign}
          color="primary"
        />
        <StatCard
          title="Day P&L"
          value={`$${accountStats.dayPnl.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          subtitle={`${accountStats.dayPnlPct.toFixed(2)}%`}
          icon={accountStats.dayPnl >= 0 ? TrendingUp : TrendingDown}
          color={accountStats.dayPnl >= 0 ? 'success' : 'danger'}
        />
        <StatCard
          title="Unrealized P&L"
          value={`$${accountStats.totalUnrealizedPnl.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          icon={Activity}
          color={accountStats.totalUnrealizedPnl >= 0 ? 'success' : 'danger'}
        />
        <StatCard
          title="Realized P&L"
          value={`$${accountStats.totalRealizedPnl.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
          icon={Activity}
          color={accountStats.totalRealizedPnl >= 0 ? 'success' : 'danger'}
        />
      </div>

      {/* Positions Summary */}
      <div className="card">
        <h2 className="text-xl font-semibold mb-4">Open Positions</h2>
        {positions.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No open positions</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-sm text-gray-500 border-b border-gray-800">
                  <th className="pb-2">Symbol</th>
                  <th className="pb-2 text-right">Quantity</th>
                  <th className="pb-2 text-right">Avg Price</th>
                  <th className="pb-2 text-right">Current Price</th>
                  <th className="pb-2 text-right">P&L</th>
                  <th className="pb-2 text-right">P&L %</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {positions.map((position: any) => {
                  const pnlPercent = position.avgPrice > 0
                    ? ((position.currentPrice - position.avgPrice) / position.avgPrice) * 100
                    : 0;
                  const isPositive = position.unrealizedPnl >= 0;

                  return (
                    <tr key={position.id} className="border-b border-gray-800">
                      <td className="py-3 font-medium">{position.symbol.symbol}</td>
                      <td className="py-3 text-right">{position.quantity}</td>
                      <td className="py-3 text-right">${position.avgPrice.toFixed(2)}</td>
                      <td className="py-3 text-right">${position.currentPrice?.toFixed(2) || '-'}</td>
                      <td className={`py-3 text-right font-medium ${isPositive ? 'text-success-500' : 'text-danger-500'}`}>
                        ${position.unrealizedPnl.toFixed(2)}
                      </td>
                      <td className={`py-3 text-right ${isPositive ? 'text-success-500' : 'text-danger-500'}`}>
                        {pnlPercent.toFixed(2)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Account Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Account Details</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Account Number</dt>
              <dd className="font-medium">{accountData.accountNumber}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Cash</dt>
              <dd className="font-medium">${accountData.cash.toLocaleString('en-US', { minimumFractionDigits: 2 })}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Buying Power</dt>
              <dd className="font-medium">${accountData.buyingPower.toLocaleString('en-US', { minimumFractionDigits: 2 })}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Day Start Equity</dt>
              <dd className="font-medium">${accountStats.dayStartEquity.toLocaleString('en-US', { minimumFractionDigits: 2 })}</dd>
            </div>
          </dl>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold mb-3">Trading Stats</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Open Positions</dt>
              <dd className="font-medium">{accountStats.positionCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Total Orders</dt>
              <dd className="font-medium">{accountStats.orderCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Filled Orders</dt>
              <dd className="font-medium">{accountStats.filledOrderCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Position Value</dt>
              <dd className="font-medium">${accountStats.totalPositionValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  color: 'primary' | 'success' | 'danger';
}

function StatCard({ title, value, subtitle, icon: Icon, color }: StatCardProps) {
  const colorClasses = {
    primary: 'bg-primary-600/20 text-primary-500',
    success: 'bg-success-600/20 text-success-500',
    danger: 'bg-danger-600/20 text-danger-500',
  };

  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500 mb-1">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
          {subtitle && <p className={`text-sm mt-1 ${color === 'success' ? 'text-success-500' : color === 'danger' ? 'text-danger-500' : 'text-gray-400'}`}>{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          <Icon size={24} />
        </div>
      </div>
    </div>
  );
}
