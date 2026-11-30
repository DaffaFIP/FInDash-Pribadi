import CategoryBudgetBoard from "../components/CategoryBudgetBoard";
import { todayWIB } from "../utils/time";
import FinanceChart from "./FinanceChart";
import CategoryChart from "./CategoryChart";
import Doughnut from "./Doughnut";

export default function Analytics() {
  const today = todayWIB();

  return (
    <div className="p-3 sm:p-6 transition-colors">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Grafik Arus Kas */}
        <FinanceChart />

        {/* Distribusi & Tren Kategori */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <CategoryChart />
          <Doughnut />
        </div>

        {/* Realisasi vs Limit Kategori Bulan Berjalan */}
        <CategoryBudgetBoard
          year={today.getFullYear()}
          month={today.getMonth()}
        />
      </div>
    </div>
  );
}
