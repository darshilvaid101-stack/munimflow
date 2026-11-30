import { NextRequest, NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseTallyMasterXml, SAMPLE_TALLY_MASTER_XML } from "@/lib/compliance";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let xmlString: string;
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const body = await request.json();
    if (body.useSample) {
      xmlString = SAMPLE_TALLY_MASTER_XML;
    } else if (body.xml) {
      xmlString = body.xml;
    } else {
      return NextResponse.json(
        { error: "Provide { useSample: true } or { xml: '...' }" },
        { status: 400 }
      );
    }
  } else if (
    contentType.includes("application/xml") ||
    contentType.includes("text/xml")
  ) {
    xmlString = await request.text();
  } else {
    return NextResponse.json(
      { error: "Send JSON with { xml: '...' } or { useSample: true }, or raw XML" },
      { status: 400 }
    );
  }

  const parsed = parseTallyMasterXml(xmlString);
  const biz = store.getActiveBusiness();

  let partiesAdded = 0;
  const importedParties: Array<{ name: string; aliases: string[] }> = [];
  for (const p of parsed.parties) {
    const exists = biz.parties.some(
      (ep) =>
        (p.gstin && ep.gstin === p.gstin) ||
        ep.name.toLowerCase() === p.name.toLowerCase()
    );
    if (!exists) {
      biz.parties.push({ ...p, id: `party-imp-${Date.now()}-${partiesAdded}` });
      importedParties.push({ name: p.name, aliases: p.aliases });
      partiesAdded++;
    }
  }

  let skusAdded = 0;
  const importedSkus: Array<{ name: string; aliases: string[]; unit: string }> = [];
  for (const s of parsed.skus) {
    const exists = biz.skus.some(
      (es) =>
        (es.hsn === s.hsn && es.name.toLowerCase() === s.name.toLowerCase()) ||
        es.name.toLowerCase() === s.name.toLowerCase()
    );
    if (!exists) {
      biz.skus.push({ ...s, id: `sku-imp-${Date.now()}-${skusAdded}` });
      importedSkus.push({ name: s.name, aliases: s.vernacularAliases, unit: s.unit });
      skusAdded++;
    }
  }

  store.updateActiveBusiness(biz);

  return NextResponse.json({
    ok: true,
    imported: { parties: partiesAdded, skus: skusAdded },
    importedDetails: { parties: importedParties, skus: importedSkus },
    parsed: { parties: parsed.parties.length, skus: parsed.skus.length },
  });
}
