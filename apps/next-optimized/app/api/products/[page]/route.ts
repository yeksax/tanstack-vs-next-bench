import { getProductsCached } from "@/lib/cached";
import { allPages } from "@/lib/params";

// Handler GET com dados em cache: pré-renderizado no build para os params conhecidos.
export const generateStaticParams = allPages;

export async function GET(_req: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  return Response.json(await getProductsCached(Number(page)));
}
