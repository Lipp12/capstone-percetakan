"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

interface Props {
  statuses: { label: string; value: string }[];
  value: string;
  searchQuery: string;
}

export default function OrderStatusFilter({ statuses, value, searchQuery }: Props) {
  const router = useRouter();

  return (
    <label className="relative block w-full sm:w-64">
      <span className="sr-only">Filter status pesanan</span>
      <select
        aria-label="Filter status pesanan"
        value={value}
        onChange={(e) => {
          const params = new URLSearchParams();
          if (e.target.value !== "ALL") params.set("status", e.target.value);
          if (searchQuery) params.set("search", searchQuery);
          router.push(`/admin/orders?${params.toString()}`);
        }}
        className="w-full appearance-none rounded-lg border border-outline-variant bg-white py-2.5 pl-3 pr-9 text-sm font-medium text-on-surface outline-none transition focus:border-primary focus:ring-1 focus:ring-primary"
      >
        {statuses.map((st) => (
          <option key={st.value} value={st.value}>
            {st.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
    </label>
  );
}
