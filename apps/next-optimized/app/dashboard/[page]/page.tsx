import { Suspense } from "react";
import { cookies } from "next/headers";
import { ProductTable } from "@/components/product-table";
import { Counter } from "@/components/counter";
import { allPages } from "@/lib/params";

// Página personalizada: Partial Prerendering. O shell + a tabela em cache são estáticos;
// só a saudação (lê cookies) é renderizada por request e chega via streaming.
export const generateStaticParams = allPages;

async function Greeting() {
  const jar = await cookies();
  const user = jar.get("user")?.value ?? "guest";
  const cart = Number(jar.get("cart")?.value ?? 0);
  return <p>Welcome back, {user}. You have {cart} items in your cart.</p>;
}

export default async function Dashboard({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  return (
    <main>
      <h1>Your dashboard</h1>
      <Suspense fallback={<p>Loading your account…</p>}>
        <Greeting />
      </Suspense>
      <Counter />
      <ProductTable page={Number(page)} />
    </main>
  );
}
