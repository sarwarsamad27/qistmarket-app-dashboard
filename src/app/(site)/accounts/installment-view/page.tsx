"use client";

import InstallmentsView from "@/components/Installments/InstallmentsView";

// Accounts → the same Installments View as the outlet portal, across every outlet
// (opened from the account-category cards on Monthly Installments, e.g. ?category=defaulter).
export default function AccountsInstallmentViewPage() {
  return <InstallmentsView adminMode />;
}
