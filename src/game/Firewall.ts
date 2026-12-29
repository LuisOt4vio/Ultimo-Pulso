import type { Detail } from "./beast";
import { corruption } from "./Corruption";

export function firewall(interceptor: boolean, detail?: Detail) {
  return corruption(interceptor ? 1 : 0, detail);
}
export function warden(detail?: Detail) {
  return corruption(2, detail);
}
