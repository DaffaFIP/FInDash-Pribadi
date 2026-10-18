import FinanceChart from "./FinanceChart";
import CategoryChart from "./CategoryChart";
import Doughnut from "./Doughnut";

export default function Analytics() {
  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 p-3 sm:p-6 transition-colors">
      <div className="mx-auto max-w-6xl space-y-6">



        {/* Time-Series Trend Chart */}
        <FinanceChart />

        {/* Category Breakdown Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CategoryChart />
          <Doughnut />
        </div>

      </div>
    </div>
  );
}
