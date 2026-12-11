import { cacheLife } from "next/cache";
import { getProducts } from "./data";

// Cache de dados: uma consulta ao banco por página por hora, compartilhada por todos os requests.
export async function getProductsCached(page: number) {
  "use cache";
  cacheLife("hours");
  return getProducts(page);
}
