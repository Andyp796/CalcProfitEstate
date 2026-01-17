"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  DEFAULT_INPUT,
  type CalcInput,
  type CalcResult,
  calculateMetrics
} from "@/lib/calc";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type TabKey = "yield" | "horizon";

type SavedCalculation = {
  id: string;
  name: string;
  date: string;
  data: CalcInput;
};

const schema = z.object({
  price: z.coerce.number().positive("Введите положительное значение"),
  monthly_rent_gross: z.coerce.number().min(0, "Не может быть меньше 0"),
  vacancy_rate: z.coerce
    .number()
    .min(0, "Минимум 0%")
    .max(50, "Максимум 50%"),
  annual_appreciation: z.coerce
    .number()
    .min(-30, "Минимум -30%")
    .max(30, "Максимум 30%"),
  maintenance_monthly: z.coerce.number().min(0, "Не может быть меньше 0"),
  tax_annual: z.coerce.number().min(0, "Не может быть меньше 0"),
  transaction_costs_pct: z.coerce
    .number()
    .min(0, "Минимум 0%")
    .max(15, "Максимум 15%"),
  alt_rate: z.coerce.number().min(0, "Минимум 0%").max(30, "Максимум 30%"),
  horizon_years: z.coerce.number().min(1, "Минимум 1 год").max(30, "Максимум 30")
});

type FormValues = z.infer<typeof schema>;

const LAST_CALC_KEY = "rental-yield:last";
const SAVED_CALC_KEY = "rental-yield:saved";

const currencyFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0
});

const percentFormatter = new Intl.NumberFormat("ru-RU", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 2
});

const numberFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 2
});

const fieldLabels: Record<keyof CalcInput, string> = {
  price: "Стоимость объекта, ₽",
  monthly_rent_gross: "Аренда в месяц (грязная), ₽",
  vacancy_rate: "Доля простоя, %",
  annual_appreciation: "Рост цены в год, %",
  maintenance_monthly: "Ежемесячные расходы, ₽",
  tax_annual: "Налог в год, ₽",
  transaction_costs_pct: "Разовые издержки, %",
  alt_rate: "Альтернативная доходность, %",
  horizon_years: "Горизонт анализа, лет"
};

const fieldOrder: Array<keyof CalcInput> = [
  "price",
  "monthly_rent_gross",
  "vacancy_rate",
  "annual_appreciation",
  "maintenance_monthly",
  "tax_annual",
  "transaction_costs_pct",
  "alt_rate",
  "horizon_years"
];

function toQueryParams(values: CalcInput) {
  const params = new URLSearchParams();
  (Object.entries(values) as Array<[keyof CalcInput, number]>).forEach(
    ([key, value]) => {
      params.set(key, String(value));
    }
  );
  return params;
}

function parseQueryParams(params: URLSearchParams): Partial<CalcInput> {
  const result: Partial<CalcInput> = {};
  fieldOrder.forEach((key) => {
    const value = params.get(key);
    if (value === null) {
      return;
    }
    const parsed = Number(value);
    if (!Number.isNaN(parsed)) {
      result[key] = parsed;
    }
  });
  return result;
}

function formatCurrency(value: number) {
  return currencyFormatter.format(value);
}

function formatPercent(value: number) {
  return percentFormatter.format(value);
}

function formatNumber(value: number) {
  return numberFormatter.format(value);
}

export default function HomePage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<TabKey>("yield");
  const [result, setResult] = useState<CalcResult>(() =>
    calculateMetrics(DEFAULT_INPUT)
  );
  const [lastInput, setLastInput] = useState<CalcInput>(DEFAULT_INPUT);
  const [saved, setSaved] = useState<SavedCalculation[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    getValues
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_INPUT,
    mode: "onSubmit"
  });

  const assumptions = useMemo(
    () => [
      {
        label: "Валовая аренда в год",
        value: formatCurrency(result.gross_rent_annual)
      },
      {
        label: "Потери от простоя",
        value: formatCurrency(result.vacancy_loss)
      },
      {
        label: "Ежегодные расходы",
        value: formatCurrency(lastInput.maintenance_monthly * 12)
      },
      {
        label: "Налог",
        value: formatCurrency(lastInput.tax_annual)
      },
      {
        label: "NOI",
        value: formatCurrency(result.net_operating_income)
      }
    ],
    [lastInput.maintenance_monthly, lastInput.tax_annual, result]
  );

  const updateResult = (values: CalcInput) => {
    setLastInput(values);
    setResult(calculateMetrics(values));
  };

  const applyValues = (values: Partial<CalcInput>) => {
    (Object.entries(values) as Array<[keyof CalcInput, number]>).forEach(
      ([key, value]) => {
        setValue(key, value, { shouldValidate: true });
      }
    );
    const merged = { ...getValues(), ...values } as CalcInput;
    updateResult(merged);
  };

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const queryValues = searchParams ? parseQueryParams(searchParams) : {};
    if (Object.keys(queryValues).length > 0) {
      applyValues(queryValues);
      return;
    }
    const stored = window.localStorage.getItem(LAST_CALC_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as CalcInput;
        applyValues(parsed);
      } catch {
        window.localStorage.removeItem(LAST_CALC_KEY);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const savedRaw = window.localStorage.getItem(SAVED_CALC_KEY);
    if (!savedRaw) {
      return;
    }
    try {
      const parsed = JSON.parse(savedRaw) as SavedCalculation[];
      setSaved(parsed);
    } catch {
      window.localStorage.removeItem(SAVED_CALC_KEY);
    }
  }, []);

  const onSubmit = (values: FormValues) => {
    updateResult(values);
    const params = toQueryParams(values);
    router.replace(`${pathname}?${params.toString()}`);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LAST_CALC_KEY, JSON.stringify(values));
    }
  };

  const handleCopyLink = async () => {
    const values = getValues() as CalcInput;
    const params = toQueryParams(values);
    const url = `${window.location.origin}${pathname}?${params.toString()}`;
    await navigator.clipboard.writeText(url);
  };

  const handleSave = () => {
    const values = getValues() as CalcInput;
    const name = window.prompt("Название расчёта", "Расчёт");
    const entry: SavedCalculation = {
      id: crypto.randomUUID(),
      name: name?.trim() ? name.trim() : "Расчёт",
      date: new Date().toLocaleDateString("ru-RU"),
      data: values
    };
    const next = [entry, ...saved];
    setSaved(next);
    window.localStorage.setItem(SAVED_CALC_KEY, JSON.stringify(next));
  };

  const handleOpenSaved = (entry: SavedCalculation) => {
    applyValues(entry.data);
    const params = toQueryParams(entry.data);
    router.replace(`${pathname}?${params.toString()}`);
    window.localStorage.setItem(LAST_CALC_KEY, JSON.stringify(entry.data));
  };

  const handleDeleteSaved = (entry: SavedCalculation) => {
    const next = saved.filter((item) => item.id !== entry.id);
    setSaved(next);
    window.localStorage.setItem(SAVED_CALC_KEY, JSON.stringify(next));
  };

  return (
    <main className="flex flex-1 flex-col gap-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-slate-900">
          Калькулятор доходности недвижимости
        </h1>
        <p className="text-slate-600">
          Сервис считает метрики доходности и сопоставляет их с альтернативной
          ставкой. Не является инвестиционной рекомендацией.
        </p>
      </header>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <form
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          onSubmit={handleSubmit(onSubmit)}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {fieldOrder.map((field) => (
              <label key={field} className="space-y-2 text-sm">
                <span className="font-medium text-slate-700">
                  {fieldLabels[field]}
                </span>
                <input
                  type="number"
                  step="any"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-base text-slate-900 shadow-sm focus:border-slate-400 focus:outline-none"
                  {...register(field)}
                />
                {errors[field] && (
                  <span className="text-xs text-red-500">
                    {errors[field]?.message}
                  </span>
                )}
              </label>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-slate-800"
            >
              Рассчитать
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400"
            >
              Скопировать ссылку с параметрами
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400"
            >
              Сохранить расчёт
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setTab("yield")}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  tab === "yield"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                Доходность
              </button>
              <button
                type="button"
                onClick={() => setTab("horizon")}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${
                  tab === "horizon"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                Горизонт
              </button>
            </div>

            {tab === "yield" ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Gross Yield</p>
                  <p className="text-2xl font-semibold">
                    {formatPercent(result.gross_yield)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Net Yield</p>
                  <p className="text-2xl font-semibold">
                    {formatPercent(result.net_yield)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Payback (NOI)</p>
                  <p className="text-2xl font-semibold">
                    {result.payback_years === null
                      ? "не рассчитывается"
                      : `${formatNumber(result.payback_years)} лет`}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Total Return</p>
                  <p className="text-2xl font-semibold">
                    {formatPercent(result.total_return)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Spread vs Alternative</p>
                  <p className="text-2xl font-semibold">
                    {formatPercent(result.spread_vs_alternative)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Opportunity Cost</p>
                  <p className="text-2xl font-semibold">
                    {formatCurrency(result.opportunity_cost)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Разница потоков в год
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">ROI за горизонт</p>
                  <p className="text-2xl font-semibold">
                    {formatPercent(result.horizon_roi)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Annualized Return</p>
                  <p className="text-2xl font-semibold">
                    {formatPercent(result.annualized_return_approx)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">Total Profit</p>
                  <p className="text-2xl font-semibold">
                    {formatCurrency(result.total_profit)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="text-xs text-slate-500">
                    Total Profit vs Alternative
                  </p>
                  <p className="text-2xl font-semibold">
                    {formatCurrency(result.compare_total_profit)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Допущения</h2>
            <div className="mt-4 grid gap-3">
              {assumptions.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between text-sm text-slate-600"
                >
                  <span>{item.label}</span>
                  <span className="font-medium text-slate-900">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          Сохранённые расчёты
        </h2>
        {saved.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            Сохранённые расчёты появятся здесь после сохранения.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {saved.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500">{item.date}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenSaved(item)}
                    className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(item)}
                    className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-600"
                  >
                    Удалить
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="pt-4 text-sm text-slate-500">
        Информация носит справочный характер и не является индивидуальной
        инвестиционной рекомендацией.
      </footer>
    </main>
  );
}
