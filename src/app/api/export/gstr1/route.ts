import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import { generateGstr1Json, generateGstr1Csv } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const biz = store.getActiveBusiness();
  const format = request.nextUrl.searchParams.get("format") || "json";

  if (format === "csv") {
    const csv = generateGstr1Csv(biz);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="munimflow-gstr1.csv"',
      },
    });
  }

  const json = generateGstr1Json(biz);
  return new NextResponse(JSON.stringify(json, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="munimflow-gstr1.json"',
    },
  });
}
