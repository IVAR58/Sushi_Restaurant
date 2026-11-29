import { getStoreData } from "@/lib/data";
import Storefront from "@/components/storefront";

export const dynamic = "force-dynamic";
export default async function HomePage() {
  const data = await getStoreData();
  return <Storefront data={data} />;
}
