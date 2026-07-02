/**
 * Clinic identity for printed receipts. Read from env with sensible fallbacks so
 * the receipt always has a header even before these are configured. Set
 * CLINIC_NAME / CLINIC_ADDRESS / CLINIC_PHONE in `.env.local` for production.
 */
export interface ClinicInfo {
  name: string;
  address: string;
  phone: string;
}

export function getClinicInfo(): ClinicInfo {
  return {
    name: process.env.CLINIC_NAME || "Silky Touch",
    address: process.env.CLINIC_ADDRESS || "",
    phone: process.env.CLINIC_PHONE || "",
  };
}
