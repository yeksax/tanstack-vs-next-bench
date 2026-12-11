import { PAGE_COUNT } from "./data";
export const allPages = () => Array.from({ length: PAGE_COUNT }, (_, i) => ({ page: String(i) }));
