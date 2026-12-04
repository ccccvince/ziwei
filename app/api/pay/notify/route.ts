import { processPaymentNotification } from "../../../../lib/server/pay";

export const runtime = "edge";

function extractPriceFromContent(text: string): string | null {
  // Regex to match "到账6.90元", "收款 6.90 元", "成功收款6.90元", "向你付款6.90元", etc.
  const match = text.match(/(?:到账|收款|付款|收入)\s*([0-9]+(?:\.[0-9]{1,2})?)\s*元?/);
  return match ? match[1] : null;
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let payId: string | undefined;
    let type: string | number | undefined;
    let price: string | number | undefined;
    let param: string | undefined;
    let sign: string | undefined;
    let key: string | undefined;
    let rawPayload: unknown = null;

    if (contentType.includes("application/json")) {
      const json = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      rawPayload = json;
      payId = String(json.payId ?? json.trade_no ?? json.orderId ?? "");
      type = (json.type as string | number) ?? "1";
      price = (json.price ?? json.money ?? json.amount) as string | number | undefined;
      param = String(json.param ?? "");
      sign = String(json.sign ?? "");
      key = String(json.key ?? json.secret ?? "");

      // If price is missing but content/text is present (e.g. forwarder app)
      if (!price && typeof json.content === "string") {
        const extracted = extractPriceFromContent(json.content);
        if (extracted) price = extracted;
      }
    } else {
      // Form URL-encoded or multipart
      const formData = await request.formData().catch(() => new FormData());
      const entries: Record<string, unknown> = {};
      for (const [k, v] of formData.entries()) {
        entries[k] = v;
      }
      rawPayload = entries;
      payId = formData.get("payId")?.toString() || formData.get("trade_no")?.toString();
      type = formData.get("type")?.toString() ?? "1";
      price = formData.get("price")?.toString() || formData.get("money")?.toString();
      param = formData.get("param")?.toString() || "";
      sign = formData.get("sign")?.toString() || "";
      key = formData.get("key")?.toString() || "";

      const content = formData.get("content")?.toString();
      if (!price && content) {
        const extracted = extractPriceFromContent(content);
        if (extracted) price = extracted;
      }
    }

    const result = await processPaymentNotification({
      payId,
      type,
      price,
      param,
      sign,
      key,
      rawPayload,
    });

    if (!result.success) {
      return new Response(result.reason || "fail", { status: 400 });
    }

    // Standard V免签 client requires plain text "success" to consider the notification handled
    return new Response("success", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    return new Response(err instanceof Error ? err.message : "server_error", { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const payId = searchParams.get("payId") || undefined;
    const type = searchParams.get("type") || "1";
    let price: string | undefined = searchParams.get("price") || searchParams.get("money") || undefined;
    const param = searchParams.get("param") || "";
    const sign = searchParams.get("sign") || undefined;
    const key = searchParams.get("key") || undefined;

    const content = searchParams.get("content");
    if (!price && content) {
      const extracted = extractPriceFromContent(content);
      if (extracted) price = extracted;
    }

    const result = await processPaymentNotification({
      payId,
      type,
      price,
      param,
      sign,
      key,
      rawPayload: Object.fromEntries(searchParams.entries()),
    });

    if (!result.success) {
      return new Response(result.reason || "fail", { status: 400 });
    }

    return new Response("success", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    return new Response(err instanceof Error ? err.message : "server_error", { status: 500 });
  }
}
