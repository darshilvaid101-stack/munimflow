import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { generateTallyXml } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export async function GET() {
  const biz = store.getActiveBusiness();
  const xml = generateTallyXml(biz);

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": 'attachment; filename="munimflow-tally.xml"',
    },
  });
}
