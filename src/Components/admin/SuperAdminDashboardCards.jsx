import React from "react";
import {
  Users,
  Activity,
  ShoppingBag,
  UserCheck,
  MessageSquare,
  Clock,
  Eye,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

const SuperAdminDashboardCards = ({
  isLoadingUser,
  isLoadingStats,
  onlineUserCount,
  offlineUserCount,
  totalMerchants,
  totalUsers,
}) => {
  const isLoading = isLoadingUser || isLoadingStats;

  const formatNumber = (value) => {
    if (value === null || value === undefined) return "-";
    const asNumber = Number(value);
    if (Number.isNaN(asNumber)) return "-";
    return asNumber.toLocaleString();
  };

  const dashboardCards = [
    {
      id: 1,
      title: "Users Online",
      value: isLoading ? "-" : formatNumber(onlineUserCount),
      subtitle: "Currently active",
      icon: Users,
      percentage: "+12.5%",
      isPositive: true,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      id: 2,
      title: "Users Offline",
      value: isLoading ? "-" : formatNumber(offlineUserCount),
      subtitle: "Last 24 hours",
      icon: Activity,
      percentage: "-8.2%",
      isPositive: false,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      id: 3,
      title: "Total Merchants",
      value: isLoading ? "-" : formatNumber(totalMerchants),
      subtitle: "Active merchants",
      icon: ShoppingBag,
      percentage: "+5.4%",
      isPositive: true,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      id: 4,
      title: "Merchant Users",
      value: isLoading ? "-" : formatNumber(totalUsers),
      subtitle: "Total merchant accounts",
      icon: UserCheck,
      percentage: "+18.7%",
      isPositive: true,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      id: 5,
      title: "Messages Today",
      value: "45,231",
      subtitle: "Total messages sent",
      icon: MessageSquare,
      percentage: "+23.1%",
      isPositive: true,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      id: 6,
      title: "Avg Response Time",
      value: "2.4m",
      subtitle: "Faster than yesterday",
      icon: Clock,
      percentage: "-12.3%",
      isPositive: false,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
    {
      id: 7,
      title: "Active Conversations",
      value: "1,847",
      subtitle: "Live chats now",
      icon: Eye,
      percentage: "+15.2%",
      isPositive: true,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
    },
  ];

  const renderCardSkeleton = (key) => (
    <div
      key={key}
      className="sidebar-card rounded-2xl p-6 border sidebar-border"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="h-10 w-10 rounded-full bg-muted animate-pulse" />
        <div className="h-6 w-16 rounded-full bg-muted animate-pulse" />
      </div>
      <div className="h-8 w-32 mb-2 rounded bg-muted animate-pulse" />
      <div className="h-4 w-24 rounded bg-muted animate-pulse" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {isLoading
          ? Array.from({ length: 4 }).map((_, index) =>
              renderCardSkeleton(`top-${index}`)
            )
          : dashboardCards.slice(0, 4).map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="sidebar-card rounded-2xl p-6 border sidebar-border hover:shadow-lg transition-all duration-200"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className={`${card.bgColor} p-3 rounded-full`}>
                      <Icon className={`h-6 w-6 ${card.iconColor}`} />
                    </div>
                    <div
                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                        card.isPositive
                          ? "bg-emerald-500/10 text-emerald-500"
                          : "bg-rose-500/10 text-rose-500"
                      }`}
                    >
                      {card.isPositive ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      <span>{card.percentage}</span>
                    </div>
                  </div>
                  <h3 className="sidebar-secondary-text text-sm font-medium mb-2">
                    {card.title}
                  </h3>
                  <p className="sidebar-text text-3xl font-bold mb-1">
                    {card.value}
                  </p>
                  <p className="sidebar-secondary-text text-sm">
                    {card.subtitle}
                  </p>
                </div>
              );
            })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {isLoading
          ? Array.from({ length: 3 }).map((_, index) =>
              renderCardSkeleton(`bottom-${index}`)
            )
          : dashboardCards.slice(4, 7).map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="sidebar-card rounded-2xl p-6 border sidebar-border hover:shadow-lg transition-all duration-200"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className={`${card.bgColor} p-3 rounded-full`}>
                      <Icon className={`h-6 w-6 ${card.iconColor}`} />
                    </div>
                    <div
                      className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                        card.isPositive
                          ? "bg-emerald-500/10 text-emerald-500"
                          : "bg-rose-500/10 text-rose-500"
                      }`}
                    >
                      {card.isPositive ? (
                        <TrendingUp className="h-3 w-3" />
                      ) : (
                        <TrendingDown className="h-3 w-3" />
                      )}
                      <span>{card.percentage}</span>
                    </div>
                  </div>
                  <h3 className="sidebar-secondary-text text-sm font-medium mb-2">
                    {card.title}
                  </h3>
                  <p className="sidebar-text text-3xl font-bold mb-1">
                    {card.value}
                  </p>
                  <p className="sidebar-secondary-text text-sm">
                    {card.subtitle}
                  </p>
                </div>
              );
            })}
      </div>
    </div>
  );
};

export default SuperAdminDashboardCards;


