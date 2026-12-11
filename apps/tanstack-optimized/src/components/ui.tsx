import { useState } from 'react'
import type { Product } from '#/lib/data'

export function Counter() {
  const [n, setN] = useState(0)
  return <button onClick={() => setN(n + 1)}>Added to cart: {n}</button>
}

export function ProductTable({ products }: { products: Product[] }) {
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
            <td className={p.stock < 20 ? 'low' : undefined}>{p.stock}</td>
            <td>{p.rating.toFixed(1)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
