import { ProductTable } from "@/components/product-table";
import { Counter } from "@/components/counter";
import { allPages } from "@/lib/params";

// Catálogo, igual para todo visitante: pré-renderizado para cada página (ISR via cacheLife).
export const generateStaticParams = allPages;

export default async function Products({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  return (
    <main>
      <h1>Products</h1>
      <Counter />
      <ProductTable page={Number(page)} />
    </main>
  );
}
