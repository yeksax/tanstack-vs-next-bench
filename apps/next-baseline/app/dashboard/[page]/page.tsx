import { cookies } from "next/headers";
import { getProducts } from "@/lib/data";
import { Counter } from "../../products/counter";

// Baseline: página personalizada renderizada a cada request, sem cache nenhum.
export const dynamic = "force-dynamic";

export default async function Dashboard({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const jar = await cookies();
  const user = jar.get("user")?.value ?? "guest";
  const cart = Number(jar.get("cart")?.value ?? 0);
  const products = await getProducts(Number(page));
  return (
    <main>
      <h1>Your dashboard</h1>
      <p>Welcome back, {user}. You have {cart} items in your cart.</p>
      <Counter />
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
    </main>
  );
}
