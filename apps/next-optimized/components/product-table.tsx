import { cacheLife } from "next/cache";
import { getProductsCached } from "@/lib/cached";

// Cache de UI: a tabela renderizada também fica em cache, não só as linhas.
export async function ProductTable({ page }: { page: number }) {
  "use cache";
  cacheLife("hours");
  const products = await getProductsCached(page);
  return (
    <table>
      <thead>
        <tr><th>SKU</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>Rating</th></tr>
      </thead>
      <tbody>
        {products.map((p) => (
          <tr key={p.id}>
            <td>{p.sku}</td>
            <td>{p.name}</td>
            <td>{p.category}</td>
            <td>${p.price.toFixed(2)}</td>
            <td className={p.stock < 20 ? "low" : undefined}>{p.stock}</td>
            <td>{p.rating.toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
