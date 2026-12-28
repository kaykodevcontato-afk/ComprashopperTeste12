/**
 * Cloudflare Pages Function — calcula a entrega do CompraÊ Produtos.
 *
 * Rota: base CompraÊ → loja(s) de coleta → cliente.
 * A chave do Google Maps fica somente no servidor (GOOGLE_MAPS_API_KEY),
 * nunca no index.html ou no JavaScript público do site.
 */

export const DELIVERY_BASE = {
  name: "Base CompraÊ",
  address: "Rua Artur Lício, 97, Centro, Arcoverde - PE, 56506-600, Brasil",
  lat: -8.42109,
  lng: -37.05839
};

const MAX_PICKUP_STOPS = 10;
// Caixa ampla ao redor de Arcoverde para recusar coordenadas absurdas/abuso.
const ARCOVERDE_BOUNDS = { minLat: -8.70, maxLat: -8.15, minLng: -37.35, maxLng: -36.80 };

export function calculateDeliveryFee(totalKm) {
  const km = Number(totalKm);
  if (!Number.isFinite(km) || km < 0) return null;
  if (km <= 3) return 5;
  if (km <= 5) return 7;
  if (km <= 8) return 10;
  return Number((10 + (km - 8) * 1.5).toFixed(2));
}

function deliveryBand(totalKm) {
  if (totalKm <= 3) return "Até 3 km";
  if (totalKm <= 5) return "De 3,1 a 5 km";
  if (totalKm <= 8) return "De 5,1 a 8 km";
  return "Acima de 8 km";
}

function corsOrigin(request, env) {
  const reqOrigin = request.headers.get("Origin") || "";
  const allowed = String(env.ALLOWED_ORIGIN || "").trim().replace(/\/$/, "");
  if (allowed) return reqOrigin === allowed ? allowed : "";
  if (!reqOrigin) return "";
  try {
    return new URL(reqOrigin).host === new URL(request.url).host ? reqOrigin : "";
  } catch (_) {
    return "";
  }
}

function json(data, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(origin ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" } : {})
    }
  });
}

function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function validCoords(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= ARCOVERDE_BOUNDS.minLat && lat <= ARCOVERDE_BOUNDS.maxLat
    && lng >= ARCOVERDE_BOUNDS.minLng && lng <= ARCOVERDE_BOUNDS.maxLng;
}

function sanitizePickupStops(value) {
  if (!Array.isArray(value)) return [];
  const stops = [];
  const seen = new Set();
  for (const raw of value.slice(0, MAX_PICKUP_STOPS)) {
    if (!raw || typeof raw !== "object") continue;
    const name = String(raw.name || "Loja parceira").trim().slice(0, 80) || "Loja parceira";
    const address = String(raw.address || "").trim().slice(0, 180);
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    const hasCoords = validCoords(lat, lng);
    if (!address && !hasCoords) continue;
    // Produto sem loja separada é coletado na própria base: não vira parada.
    if (hasCoords && Math.abs(lat - DELIVERY_BASE.lat) < 0.00005 && Math.abs(lng - DELIVERY_BASE.lng) < 0.00005) continue;
    if (address && normalizeText(address).includes("artur licio") && /(^|\D)97(\D|$)/.test(address)) continue;
    const key = hasCoords ? `${lat.toFixed(6)},${lng.toFixed(6)}` : normalizeText(address);
    if (seen.has(key)) continue;
    seen.add(key);
    stops.push({ name, ...(address ? { address } : {}), ...(hasCoords ? { lat, lng } : {}) });
  }
  return stops;
}

function waypointForStop(stop) {
  if (Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
    return { location: { latLng: { latitude: stop.lat, longitude: stop.lng } } };
  }
  const address = /arcoverde/i.test(stop.address)
    ? stop.address
    : `${stop.address}, Arcoverde - PE, Brasil`;
  return { address };
}

function parseDurationSeconds(value) {
  const match = String(value || "").match(/^(\d+(?:\.\d+)?)s$/);
  return match ? Number(match[1]) : null;
}

async function handleDeliveryQuote(request, env) {
  const reqOrigin = request.headers.get("Origin") || "";
  const origin = corsOrigin(request, env);
  if (reqOrigin && !origin) return json({ error: "Origem não permitida.", code: "ORIGIN_NOT_ALLOWED" }, 403);
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...(origin ? { "Access-Control-Allow-Origin": origin } : {}),
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Vary": "Origin"
      }
    });
  }
  if (request.method !== "POST") return json({ error: "Método não permitido.", code: "METHOD_NOT_ALLOWED" }, 405, origin);
  const googleMapsApiKey = String(env.GOOGLE_MAPS_API_KEY || "").trim();
  if (!googleMapsApiKey) {
    return json({
      error: "Cálculo de entrega ainda não configurado.",
      code: "DELIVERY_NOT_CONFIGURED"
    }, 503, origin);
  }

  let payload;
  try {
    payload = await request.json();
  } catch (_) {
    return json({ error: "Dados de entrega inválidos.", code: "INVALID_REQUEST" }, 400, origin);
  }

  let clientAddress = String(payload?.clientAddress || "").trim().slice(0, 240);
  if (clientAddress.length < 10) {
    return json({ error: "Informe o endereço completo de entrega.", code: "ADDRESS_NOT_FOUND" }, 400, origin);
  }
  if (!/arcoverde/i.test(clientAddress)) clientAddress += ", Arcoverde - PE, Brasil";

  const pickupStops = sanitizePickupStops(payload?.pickupStops);
  const googlePayload = {
    origin: {
      location: {
        latLng: { latitude: DELIVERY_BASE.lat, longitude: DELIVERY_BASE.lng }
      }
    },
    ...(pickupStops.length ? { intermediates: pickupStops.map(waypointForStop) } : {}),
    destination: { address: clientAddress },
    travelMode: "DRIVE",
    routingPreference: "TRAFFIC_UNAWARE",
    languageCode: "pt-BR",
    regionCode: "BR",
    units: "METRIC"
  };

  let googleResponse;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    googleResponse = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": googleMapsApiKey,
        "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.legs.distanceMeters,routes.legs.duration"
      },
      body: JSON.stringify(googlePayload),
      signal: controller.signal
    });
  } catch (error) {
    console.error("Falha ao consultar a Routes API:", error?.name || "erro");
    return json({ error: "Não foi possível calcular a entrega agora.", code: "DELIVERY_UNAVAILABLE" }, 502, origin);
  } finally {
    clearTimeout(timeout);
  }

  const result = await googleResponse.json().catch(() => ({}));
  if (!googleResponse.ok) {
    const googleMessage = String(result?.error?.message || "");
    console.error("Routes API recusou o cálculo:", googleResponse.status, String(result?.error?.status || ""), googleMessage.slice(0, 240));
    const addressProblem = googleResponse.status === 400
      && /address|geocod|not found|waypoint|location/i.test(googleMessage);
    return json({
      error: addressProblem
        ? "Não localizei esse endereço. Confira rua, número, bairro e CEP."
        : "Não foi possível calcular a entrega agora.",
      code: addressProblem ? "ADDRESS_NOT_FOUND" : "DELIVERY_UNAVAILABLE"
    }, addressProblem ? 422 : 502, origin);
  }

  const route = Array.isArray(result.routes) ? result.routes[0] : null;
  const distanceMeters = Number(route?.distanceMeters);
  if (!route || !Number.isFinite(distanceMeters) || distanceMeters < 0) {
    return json({
      error: "Não localizei esse endereço. Confira rua, número, bairro e CEP.",
      code: "ADDRESS_NOT_FOUND"
    }, 422, origin);
  }

  const totalKm = Number((distanceMeters / 1000).toFixed(3));
  const labels = [DELIVERY_BASE.name, ...pickupStops.map(stop => stop.name), "Cliente"];
  const legs = (Array.isArray(route.legs) ? route.legs : []).map((leg, index) => {
    const km = Number((Number(leg.distanceMeters || 0) / 1000).toFixed(3));
    const seconds = parseDurationSeconds(leg.duration);
    return {
      from: labels[index] || "Ponto",
      to: labels[index + 1] || "Cliente",
      km,
      durationMinutes: seconds == null ? null : Math.max(1, Math.round(seconds / 60))
    };
  });
  const durationSeconds = parseDurationSeconds(route.duration);

  return json({
    fee: calculateDeliveryFee(totalKm),
    totalKm,
    durationMinutes: durationSeconds == null ? null : Math.max(1, Math.round(durationSeconds / 60)),
    band: deliveryBand(totalKm),
    base: DELIVERY_BASE,
    pickupStops,
    legs
  }, 200, origin);
}

export async function onRequest(context) {
  return handleDeliveryQuote(context.request, context.env);
}

export default { fetch: handleDeliveryQuote };
