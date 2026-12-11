import { getProducts } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const page = Number(new URL(req.url).searchParams.get("page") ?? 0);
  return Response.json(await getProducts(page));
}
