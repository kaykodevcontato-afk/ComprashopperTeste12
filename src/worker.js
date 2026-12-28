import deliveryQuote from "../functions/api/delivery-quote.js";
import orderEmail from "../functions/api/order-email.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/delivery-quote") {
      return deliveryQuote.fetch(request, env, ctx);
    }
    if (url.pathname === "/api/order-email") {
      return orderEmail.fetch(request, env, ctx);
    }
    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Rota não encontrada." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
