// CompraÊ - catálogo demonstrativo e fluxo inicial de carrinho.
const WHATSAPP_NUMBER = ""; // Opcional: DDI + DDD + número. Ex.: 5587999999999
const ORDER_RECEIVER_EMAIL = "comprae.shopper@gmail.com";

// Os produtos são carregados do bloco productCatalog no index.html.
const PRODUCT_CATALOG_IDS = [
  "products-mercado",
  "products-farmacia",
  "products-pet-shop",
  "products-frutas-hortifruti"
];
const products = PRODUCT_CATALOG_IDS.flatMap(id => {
  const catalog = document.getElementById(id);
  if (!catalog) return [];
  try {
    const parsed = JSON.parse(catalog.textContent);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error(`Erro no cadastro de produtos (${id}). Confira as vírgulas e chaves do JSON.`, error);
    return [];
  }
}).filter(product => product.category !== "Farmácia"); // Farmácia fica indisponível enquanto estiver EM BREVE.

// O carrinho principal recebe somente os produtos da vitrine Produtos.
const allCartProducts = [...products];
const findProduct = id => allCartProducts.find(product => String(product.id) === String(id));

// Carrinho salvo: se o localStorage estiver corrompido ou indisponível,
// o site continua funcionando com carrinho vazio em vez de quebrar.
function loadCart(){
  try{
    const saved=JSON.parse(localStorage.getItem("comprae-cart")||"[]");
    if(!Array.isArray(saved))return [];
    return saved.filter(item=>item&&findProduct(item.id)&&Number(item.qty)>0)
      .map(item=>({...item,qty:Math.min(999,Math.max(1,Math.floor(Number(item.qty))||1))}));
  }catch(error){console.warn("Carrinho salvo ilegível; começando vazio.",error);return [];}
}
let cart = loadCart();
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const safeImage=value=>typeof value==="string"&&(/^(assets\/|https:\/\/)/.test(value.trim()))?value.trim():"";
const normalizeText=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
let activeFilter = "Todos";

const money = value => Number(value || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const productGrid = document.getElementById("productGrid");
let productsDisplayLimit = 20;

function saveCart(){ try{localStorage.setItem("comprae-cart",JSON.stringify(cart));}catch(error){console.warn("Não foi possível salvar o carrinho.",error);} }
function renderProducts(){
  const term = normalizeText(document.getElementById("productSearch").value.trim());
  const filteredProducts = products.filter(p => (activeFilter==="Todos" || p.category===activeFilter) && (!term || normalizeText(`${p.name||""} ${p.category||""} ${p.description||""}`).includes(term)));
  const visible = filteredProducts.slice(0, productsDisplayLimit);
  const showMoreWrap = document.getElementById("showMoreWrap");
  if (showMoreWrap) showMoreWrap.hidden = filteredProducts.length <= productsDisplayLimit;
  productGrid.innerHTML = visible.length ? visible.map(p => {
    const options = p.salesOptions || [];
    const firstOption = options[0];
    const isWeight = Boolean(p.weightPricing);
    const shownPrice = options.length || isWeight ? null : p.price;
    return `
    <article class="product-card">
      <div class="product-visual"><span class="product-category">${escapeHtml(p.category)}</span>${safeImage(p.image) ? `<img src="${escapeHtml(safeImage(p.image))}" alt="${escapeHtml(p.name)}" loading="lazy" decoding="async">` : escapeHtml(p.icon || "")}</div>
      <div class="product-info"><h3>${escapeHtml(p.name)}</h3><p>${escapeHtml(p.description||"")}</p>
        ${isWeight ? `<label class="sale-option-label" for="weight-mode-${p.id}">Como deseja comprar?</label><select class="sale-option-select" id="weight-mode-${p.id}" data-weight-mode="${p.id}" required><option value="" selected disabled>Selecione uma opção</option><option value="100">100 g</option><option value="1000">1 kg</option><option value="livre">Livre — escolha a partir de 40 g</option></select><input class="sale-option-select weight-grams-input" id="grams-${p.id}" data-weight-grams="${p.id}" type="number" min="${p.weightPricing.minGrams}" max="${p.weightPricing.maxGrams}" step="${p.weightPricing.stepGrams}" value="${p.weightPricing.minGrams}" inputmode="numeric" hidden><small class="product-unit" data-weight-help="${p.id}">Preço por kg: ${money(p.price)}. Selecione uma opção.</small>` : options.length ? `<label class="sale-option-label" for="sale-${p.id}">Como deseja comprar?</label><select class="sale-option-select" id="sale-${p.id}" data-sale-option="${p.id}" required><option value="" selected disabled>Selecione uma opção</option>${options.map(o=>`<option value="${escapeHtml(o.id)}">${escapeHtml(o.label)} — ${o.price == null ? "Consulte preço" : money(o.price)}</option>`).join("")}</select><small class="product-unit">Escolha uma modalidade para continuar.</small>` : `<small class="product-unit">${escapeHtml(p.weight || "")}${p.unit ? ` · Venda por ${escapeHtml(p.unit)}` : ""}</small>`}
        <div class="product-bottom"><strong class="product-price">${isWeight ? "Selecione o peso" : shownPrice == null ? "Consulte" : money(shownPrice)}${isWeight ? "" : options.length ? `<small> / ${escapeHtml(firstOption.unit)}</small>` : ""}</strong><button class="add-button" data-add="${p.id}" data-option="" ${options.length || isWeight ? "disabled" : ""} aria-label="Adicionar ${escapeHtml(p.name)} ao carrinho" title="${options.length || isWeight ? "Selecione como deseja comprar" : "Adicionar ao carrinho"}">+</button></div>
      </div>
    </article>`;
  }).join("") : `<p class="muted">Nenhum produto encontrado.</p>`;
}
function getSelectedOption(productId){
  const select=document.querySelector(`[data-sale-option="${productId}"]`);
  const p=findProduct(productId);
  return p && p.salesOptions ? p.salesOptions.find(option=>option.id===(select ? select.value : p.salesOptions[0].id)) : null;
}
function addToCart(id, optionId="", grams=null){
  const p=findProduct(id);
  const option=p && p.salesOptions ? p.salesOptions.find(o=>o.id===optionId) : null;
  if(p && p.salesOptions && !option){ alert("Escolha como deseja comprar este produto antes de adicionar ao carrinho."); return; }
  if(p && p.weightPricing){
    const mode=document.querySelector(`[data-weight-mode="${id}"]`)?.value;
    const input=document.querySelector(`[data-weight-grams="${id}"]`);
    if(!mode){alert("Escolha 100 g, 1 kg ou a opção Livre.");return;}
    grams=mode === "livre" ? Number(input?.value) : Number(mode);
    if(!Number.isInteger(grams) || grams<p.weightPricing.minGrams || grams>p.weightPricing.maxGrams){alert(`Na opção Livre, informe um peso entre ${p.weightPricing.minGrams} g e ${p.weightPricing.maxGrams} g.`);return;}
  }
  const key=p && p.weightPricing ? `g${grams}` : option ? option.id : "default";
  const found=cart.find(item=>String(item.id)===String(id) && (item.optionId || "default")===key);
  if(found) found.qty=Math.min(999,found.qty+1); else cart.push({id,optionId:key,grams: p && p.weightPricing ? grams : null,qty:1});
  invalidateDeliveryQuote();
  saveCart(); renderCart();
}
function changeQty(id,delta,optionId="default"){
  const item=cart.find(i=>String(i.id)===String(id) && (i.optionId || "default")===optionId); if(!item)return;
  item.qty=Math.min(999,item.qty+delta); if(item.qty<=0) cart=cart.filter(i=>!(String(i.id)===String(id) && (i.optionId || "default")===optionId));
  invalidateDeliveryQuote();
  saveCart(); renderCart();
}
function getItemPrice(p,item){
  if(p.weightPricing) return Number((p.price * Number(item.grams || (item.optionId === "kg" ? 1000 : item.optionId === "100g" ? 100 : p.weightPricing.minGrams)) / 1000).toFixed(2));
  if(p.salesOptions){const option=p.salesOptions.find(o=>o.id===(item.optionId || p.salesOptions[0].id));return option ? option.price : null;}
  return p.price;
}
function getItemUnit(p,item){
  if(p.weightPricing) return `${Number(item.grams || (item.optionId === "kg" ? 1000 : item.optionId === "100g" ? 100 : p.weightPricing.minGrams))} g`;
  if(p.salesOptions){const option=p.salesOptions.find(o=>o.id===(item.optionId || p.salesOptions[0].id));return option ? option.unit : "unidade";}
  return p.unit || "unidade";
}
function getItemDescription(p,item){
  if(p.cartDescription) return p.cartDescription;
  if(p.weightPricing) return `${Number(item.grams || (item.optionId === "kg" ? 1000 : item.optionId === "100g" ? 100 : p.weightPricing.minGrams))} gramas`;
  if(p.salesOptions){const option=p.salesOptions.find(o=>o.id===(item.optionId || p.salesOptions[0].id));return option ? option.detail : "";}
  return p.weight || p.unit || "unidade";
}
function getSubtotal(){return cart.reduce((sum,item)=>{const p=findProduct(item.id);const price=p ? getItemPrice(p,item) : null;return sum+(price != null ? price*item.qty : 0)},0)}
// Regra comercial CompraÊ: comissão por faixa. A entrega do CompraÊ Produtos
// é calculada pela distância total base CompraÊ → loja → cliente (v1.6.0).
// Faixas validadas no servidor: até 3 km R$ 5; até 5 km R$ 7; até 8 km
// R$ 10; acima de 8 km, R$ 10 + R$ 1,50 por km adicional.
function getCommission(subtotal){
  if(subtotal >= 100) return 10;
  if(subtotal >= 50) return 8;
  if(subtotal >= 25) return 5;
  return subtotal > 0 ? 2.50 : 0;
}
const DELIVERY_BASE = {
  name: "Base CompraÊ",
  address: "Rua Artur Lício, 97, Centro, Arcoverde - PE, 56506-600, Brasil",
  lat: -8.42109,
  lng: -37.05839
};
let deliveryQuote = null;
let deliveryQuoteLoading = false;
let deliveryQuoteError = "";
let deliveryQuoteErrorCode = "";
function cartSignature(){return JSON.stringify(cart);}
function checkoutAddressData(){
  const form=document.getElementById("checkoutForm");
  if(!form) return {};
  const data=Object.fromEntries(new FormData(form).entries());
  return {
    endereco:String(data.endereco||"").trim(),
    numero:String(data.numero||"").trim(),
    bairro:String(data.bairro||"").trim(),
    cep:String(data.cep||"").replace(/\D/g,"")
  };
}
function addressSignature(data=checkoutAddressData()){
  return [data.endereco,data.numero,data.bairro,data.cep].map(value=>normalizeText(value)).join("|");
}
function deliveryQuoteIsCurrent(){
  return Boolean(deliveryQuote && deliveryQuote.cartKey===cartSignature() && deliveryQuote.addressKey===addressSignature());
}
function invalidateDeliveryQuote(){
  deliveryQuote=null;
  deliveryQuoteError="";
  deliveryQuoteErrorCode="";
}
function getPickupStops(){
  const stops=[]; const seen=new Set();
  for(const item of cart){
    const product=findProduct(item.id); if(!product) continue;
    const address=String(product.pickupAddress||"").trim().slice(0,180);
    const lat=Number(product.pickupLat), lng=Number(product.pickupLng);
    const hasCoords=Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180;
    if(!address&&!hasCoords) continue; // sem loja cadastrada, coleta na base
    const key=hasCoords?`${lat.toFixed(6)},${lng.toFixed(6)}`:normalizeText(address);
    if(seen.has(key)) continue;
    seen.add(key);
    stops.push({
      name:String(product.pickupName||"Loja parceira").trim().slice(0,80)||"Loja parceira",
      ...(address?{address}:{}),
      ...(hasCoords?{lat,lng}:{})
    });
    if(stops.length>=10) break;
  }
  return stops;
}
function getOrderTotals(){
  const subtotal=getSubtotal();
  const commission=getCommission(subtotal);
  const deliveryKnown=Boolean(cart.length&&deliveryQuoteIsCurrent());
  const delivery=deliveryKnown?Number(deliveryQuote.fee):null;
  return {subtotal,commission,delivery,deliveryKnown,total:subtotal+commission+(delivery||0)};
}
function deliveryText(totals=getOrderTotals()){
  if(!cart.length) return money(0);
  if(deliveryQuoteLoading) return "Calculando...";
  return totals.deliveryKnown?money(totals.delivery):"A calcular";
}
function formatKm(value){
  const km=Number(value);
  return Number.isFinite(km)?`${km.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})} km`:"distância não informada";
}
function updateDeliveryQuoteUi(totals=getOrderTotals()){
  const status=document.getElementById("deliveryQuoteStatus");
  const button=document.getElementById("calculateDeliveryButton");
  const box=status?.closest(".delivery-quote-box");
  if(button){button.disabled=deliveryQuoteLoading||!cart.length;button.textContent=deliveryQuoteLoading?"Calculando...":"Calcular entrega";}
  if(!status||!box) return;
  box.classList.remove("is-ok","is-error");
  if(!cart.length){status.textContent="Adicione produtos ao carrinho para calcular a entrega.";return;}
  if(deliveryQuoteLoading){status.textContent="Calculando a rota base CompraÊ → loja → cliente...";return;}
  if(totals.deliveryKnown){
    box.classList.add("is-ok");
    status.textContent=`Entrega calculada para seu endereço: ${money(totals.delivery)} (${formatKm(deliveryQuote.totalKm)} no total).`;
    return;
  }
  if(deliveryQuoteError){
    box.classList.add("is-error");
    status.textContent=deliveryQuoteError;
    return;
  }
  status.textContent="Informe endereço, número, bairro e CEP. O cálculo soma base CompraÊ → loja → cliente.";
}
async function calculateDeliveryQuote(){
  if(deliveryQuoteLoading||!cart.length) return deliveryQuoteIsCurrent()?deliveryQuote:null;
  const data=checkoutAddressData();
  if(!data.endereco||!data.numero||!data.bairro||data.cep.length!==8){
    deliveryQuote=null;
    deliveryQuoteError="Preencha endereço, número, bairro e CEP com 8 dígitos para calcular a entrega.";
    renderCart();
    return null;
  }
  const cartKey=cartSignature();
  const addressKey=addressSignature(data);
  const clientAddress=`${data.endereco}, ${data.numero} - ${data.bairro}, Arcoverde - PE, ${data.cep.replace(/^(\d{5})(\d{3})$/,"$1-$2")}, Brasil`;
  deliveryQuoteLoading=true;
  deliveryQuoteError="";
  renderCart();
  try{
    const response=await fetch("/api/delivery-quote",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({clientAddress,pickupStops:getPickupStops()})
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok){
      const error=new Error(result.error||"Não foi possível calcular a entrega agora.");
      error.code=result.code||"DELIVERY_UNAVAILABLE";
      throw error;
    }
    const fee=Number(result.fee), totalKm=Number(result.totalKm);
    if(!Number.isFinite(fee)||fee<0||!Number.isFinite(totalKm)||totalKm<0) throw new Error("Resposta de entrega inválida.");
    if(cartKey!==cartSignature()||addressKey!==addressSignature()){
      deliveryQuote=null;
      deliveryQuoteError="O carrinho ou o endereço mudou. Calcule a entrega novamente.";
      return null;
    }
    deliveryQuote={...result,fee,totalKm,cartKey,addressKey};
    return deliveryQuote;
  }catch(error){
    deliveryQuote=null;
    deliveryQuoteError=error.code==="ADDRESS_NOT_FOUND"
      ? "Não localizei esse endereço. Confira rua, número, bairro e CEP e tente novamente."
      : "Não consegui calcular a entrega agora. Você pode enviar o pedido e a equipe confirma a entrega antes do pagamento.";
    deliveryQuoteErrorCode=error.code||"DELIVERY_UNAVAILABLE";
    return null;
  }finally{
    deliveryQuoteLoading=false;
    renderCart();
  }
}
function renderCart(){
  const count=cart.reduce((sum,item)=>sum+item.qty,0);
  document.getElementById("cartCount").textContent=count;
  const totals=getOrderTotals();
  document.getElementById("cartSubtotal").textContent=money(totals.subtotal);
  document.getElementById("cartCommission").textContent=money(totals.commission);
  document.getElementById("cartDelivery").textContent=deliveryText(totals);
  document.getElementById("cartTotalLabel").textContent=totals.deliveryKnown||!count?"Total do pedido":"Total parcial";
  document.getElementById("cartGrandTotal").textContent=money(totals.total);
  document.getElementById("checkoutSubtotal").textContent=money(totals.subtotal);
  document.getElementById("checkoutCommission").textContent=money(totals.commission);
  document.getElementById("checkoutDelivery").textContent=deliveryText(totals);
  document.getElementById("checkoutTotalLabel").textContent=totals.deliveryKnown||!count?"Total do pedido":"Total parcial";
  document.getElementById("checkoutTotal").textContent=money(totals.total);
  updateDeliveryQuoteUi(totals);
  document.getElementById("checkoutButton").disabled=count===0;
  const container=document.getElementById("cartItems");
  if(!cart.length){container.innerHTML='<div class="empty-cart"><span>🛒</span><strong>Seu carrinho está vazio</strong><p>Adicione produtos para começar.</p></div>';return;}
  container.innerHTML=cart.map(item=>{
    const p=findProduct(item.id); if(!p)return "";
    const price=getItemPrice(p,item), unit=getItemUnit(p,item), detail=getItemDescription(p,item);
    const optionKey=item.optionId || "default";
    return `<div class="cart-line"><div class="cart-line-icon">🛒</div><div><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(detail)} · ${price == null ? "Preço a confirmar" : `${money(price)} / ${escapeHtml(unit)}`}</small><div class="qty-controls"><button type="button" data-qty="${p.id}" data-option="${escapeHtml(optionKey)}" data-delta="-1" aria-label="Diminuir quantidade de ${escapeHtml(p.name)}">−</button><b aria-label="Quantidade">${item.qty}</b><button type="button" data-qty="${p.id}" data-option="${escapeHtml(optionKey)}" data-delta="1" aria-label="Aumentar quantidade de ${escapeHtml(p.name)}">+</button></div></div><strong class="cart-line-total">${price == null ? "A confirmar" : money(price*item.qty)}</strong></div>`;
  }).join("");
}
function openCart(){document.getElementById("cartDrawer").classList.add("open");document.getElementById("cartOverlay").classList.add("show");document.getElementById("cartDrawer").setAttribute("aria-hidden","false")}
function closeCart(){document.getElementById("cartDrawer").classList.remove("open");document.getElementById("cartOverlay").classList.remove("show");document.getElementById("cartDrawer").setAttribute("aria-hidden","true")}
function clearCartAfterOrder(){
  cart=[];
  invalidateDeliveryQuote();
  saveCart();
  renderCart();
  pendingOrderData=null;
  pendingOrderNumber=null;
  document.getElementById("saveCartReturn").hidden=true;
  sendChoiceModal.classList.remove("show");
  checkoutModal.classList.remove("show");
  document.getElementById("copyOrderFeedback").textContent="Carrinho guardado e esvaziado com sucesso!";
  window.scrollTo({top:0,behavior:"smooth"});
}
function deliveryRouteLines(){
  const totals=getOrderTotals();
  if(!totals.deliveryKnown) return ["Rota de entrega: a confirmar pela equipe (base CompraÊ → loja → cliente)."];
  const legs=Array.isArray(deliveryQuote.legs)?deliveryQuote.legs:[];
  const stops=getPickupStops();
  const labels=[DELIVERY_BASE.name,...stops.map(stop=>stop.name),"Cliente"];
  const legText=legs.map((leg,index)=>`${leg.from||labels[index]||"Ponto"} → ${leg.to||labels[index+1]||"Cliente"}: ${formatKm(leg.km)}`).join(" | ");
  return [
    `Rota de entrega: ${legText||"base CompraÊ → loja → cliente"}`,
    `Distância total da entrega: ${formatKm(deliveryQuote.totalKm)}`
  ];
}
function buildOrderMessage(data){
  const lines=cart.map(item=>{
    const p=findProduct(item.id);
    if(!p) return "";
    const price=getItemPrice(p,item), unit=getItemUnit(p,item), detail=getItemDescription(p,item);
    return price == null ? `- ${p.name} (${detail} / ${unit}) | Quantidade: ${item.qty} | Preço a confirmar` : `- ${p.name} (${detail} / ${unit}) | ${item.qty} x ${money(price)} = ${money(price*item.qty)}`;
  }).filter(Boolean).join("\n");

  return [
    "COMPRAÊ — COMPRAS & ENTREGAS",
    `PEDIDO Nº ${pendingOrderNumber || "—"}`,
    `Data: ${new Date().toLocaleString("pt-BR")}`,
    "",
    `Cliente: ${data.nome}`,
    `Telefone para contato: ${data.telefone}`,
    `Esse número tem WhatsApp?: ${data.temWhatsapp || "Não informado"}`,
    `E-mail: ${data.email || "Não informado"}`,
    `Instagram: ${data.instagram || "Não informado (opcional)"}`,
    `Endereço: ${data.endereco}, ${data.numero} — ${data.bairro}`,
    `CEP: ${data.cep || "Não informado"}`,
    `Ponto de referência: ${data.referencia || "Não informado"}`,
    "",
    "PRODUTOS",
    lines,
    "",
    `Valor dos produtos: ${money(getOrderTotals().subtotal)}`,
    `Comissão CompraÊ: ${money(getOrderTotals().commission)}`,
    `Taxa de entrega: ${getOrderTotals().deliveryKnown?money(getOrderTotals().delivery):"A confirmar pela equipe"}`,
    ...deliveryRouteLines(),
    `Forma de pagamento: ${data.pagamento}`,
    `Observações: ${data.observacoes || "Nenhuma"}`,
    "",
    `${getOrderTotals().deliveryKnown?"TOTAL DO PEDIDO":"TOTAL PARCIAL (sem entrega)"}: ${money(getOrderTotals().total)}`,
    "",
    "Aguarde a confirmação da equipe CompraÊ e o envio dos dados Pix pelo contato informado. Os dados Pix serão enviados após a confirmação."
  ].join("\n");
}

function buildOrderEmailMessage(data){
  const base = buildOrderMessage(data);
  const totals = getOrderTotals();
  const itemRows = cart.map(item => {
    const p = findProduct(item.id);
    if (!p) return "";
    const price = getItemPrice(p,item), unit = getItemUnit(p,item), detail = getItemDescription(p,item);
    const value = price == null ? "A confirmar" : money(price * item.qty);
    return `${p.name} | ${detail} | Qtd.: ${item.qty} ${unit} | Unit.: ${price == null ? "A confirmar" : money(price)} | Total: ${value}`;
  }).filter(Boolean);
  const customer = [
    `Cliente: ${data.nome}`, `Telefone: ${data.telefone}`,
    `Tem WhatsApp?: ${data.temWhatsapp || "Não informado"}`, `E-mail: ${data.email || "Não informado"}`,
    `Instagram: ${data.instagram || "Não informado (opcional)"}`,
    `Endereço: ${data.endereco}, ${data.numero} — ${data.bairro}`,
    `CEP: ${data.cep || "Não informado"}`,
    `Referência: ${data.referencia || "Não informada"}`
  ].join("\n");
  const totalsText = [
    `Produtos: ${money(totals.subtotal)}`, `Comissão CompraÊ: ${money(totals.commission)}`,
    `Entrega: ${totals.deliveryKnown?money(totals.delivery):"A confirmar pela equipe"}`,
    ...deliveryRouteLines(),
    `${totals.deliveryKnown?"TOTAL":"TOTAL PARCIAL (sem entrega)"}: ${money(totals.total)}`,
    `Pagamento escolhido: ${data.pagamento} (aguardar os dados Pix enviados pela equipe CompraÊ)`,
    `Observações: ${data.observacoes || "Nenhuma"}`
  ].join("\n");
  const a4 = [
    "COMPRAÊ — PEDIDO / MODELO A4", `PEDIDO Nº ${pendingOrderNumber || "—"}`,
    new Date().toLocaleString("pt-BR"), "", customer, "", "ITENS DO PEDIDO", ...itemRows, "", totalsText
  ].join("\n");
  const thermal = [
    "COMPRAÊ", "COMPRAS & ENTREGAS", `PEDIDO Nº ${pendingOrderNumber || "—"}`,
    "------------------------------", `CLIENTE: ${data.nome}`, `TEL.: ${data.telefone}`,
    `WHATSAPP: ${data.temWhatsapp || "Não informado"}`, `E-MAIL: ${data.email || "Não informado"}`,
    `INSTAGRAM: ${data.instagram || "Não informado"}`,
    `END.: ${data.endereco}, ${data.numero} - ${data.bairro}`,
    `CEP: ${data.cep || "Não informado"}`,
    "------------------------------", "ITENS", ...itemRows, "------------------------------",
    `PRODUTOS: ${money(totals.subtotal)}`, `COMISSÃO: ${money(totals.commission)}`,
    `ENTREGA: ${totals.deliveryKnown?money(totals.delivery):"A CONFIRMAR"}`,
    ...(totals.deliveryKnown?[`DISTÂNCIA: ${formatKm(deliveryQuote.totalKm)}`]:[]),
    `${totals.deliveryKnown?"TOTAL":"TOTAL PARCIAL"}: ${money(totals.total)}`,
    `PAGAMENTO: ${data.pagamento}`, `OBS.: ${data.observacoes || "Nenhuma"}`,
    "------------------------------", "CompraÊ — Você escolhe. Nós compramos. Você recebe!"
  ].join("\n");
  return `${base}\n\n========================================\nVERSÃO PARA IMPRESSÃO A4\n========================================\n${a4}\n\n========================================\nVERSÃO PARA IMPRESSÃO TÉRMICA 58 mm\n========================================\n${thermal}`;
}

function buildApiOrder(data) {
  const items = cart.map(item => {
    const product = findProduct(item.id);
    if (!product) return null;
    const price = getItemPrice(product, item);
    const unit = getItemUnit(product, item);
    const detail = getItemDescription(product, item);
    return {
      name: product.name,
      detail,
      unit,
      qty: item.qty,
      price: price == null ? null : price
    };
  }).filter(Boolean);
  return {
    ...data,
    items,
    ...getOrderTotals(),
    pickupStops: getPickupStops(),
    deliveryQuote: deliveryQuoteIsCurrent() ? {
      fee: deliveryQuote.fee,
      totalKm: deliveryQuote.totalKm,
      durationMinutes: deliveryQuote.durationMinutes ?? null,
      legs: Array.isArray(deliveryQuote.legs) ? deliveryQuote.legs : []
    } : null
  };
}

// As fotos dos produtos são exibidas sem ação de clique ou ampliação.

function updateWeightPrice(productId, grams){const p=findProduct(productId);const select=document.querySelector(`[data-weight-mode="${productId}"]`);const card=select?.closest(".product-info");if(!p||!card)return;const price=card.querySelector(".product-price");const help=card.querySelector(`[data-weight-help="${productId}"]`);if(Number.isInteger(grams)&&grams>=p.weightPricing.minGrams&&grams<=p.weightPricing.maxGrams){price.innerHTML=`${money(p.price*grams/1000)}<small> / ${grams} g</small>`;if(help)help.textContent=`${grams} g · ${money(p.price)} por kg`; }else{price.textContent="Peso inválido";}}
productGrid.addEventListener("input",e=>{const input=e.target.closest("[data-weight-grams]");if(!input)return;const grams=Number(input.value);const p=findProduct(input.dataset.weightGrams);if(!p)return;if(Number.isInteger(grams)&&grams>=p.weightPricing.minGrams&&grams<=p.weightPricing.maxGrams){input.setCustomValidity("");updateWeightPrice(input.dataset.weightGrams,grams);}else{input.setCustomValidity(`Escolha de ${p.weightPricing.minGrams} g a ${p.weightPricing.maxGrams} g.`);input.closest(".product-info").querySelector(".product-price").textContent="Peso inválido";}});
productGrid.addEventListener("change",e=>{const weightSelect=e.target.closest("[data-weight-mode]");if(weightSelect){const id=weightSelect.dataset.weightMode;const input=document.querySelector(`[data-weight-grams="${id}"]`);const button=weightSelect.closest(".product-info").querySelector("[data-add]");if(weightSelect.value==="livre"){input.hidden=false;input.value=40;updateWeightPrice(id,40);}else{input.hidden=true;input.value=weightSelect.value;updateWeightPrice(id,Number(weightSelect.value));}button.disabled=false;button.title="Adicionar ao carrinho";return;}const select=e.target.closest("[data-sale-option]");if(!select)return;const p=findProduct(select.dataset.saleOption);const option=p.salesOptions.find(o=>o.id===select.value);const card=select.closest(".product-info");const button=card.querySelector("[data-add]");if(!option){button.disabled=true;button.dataset.option="";return;}card.querySelector(".product-unit").textContent=option.detail || option.label;card.querySelector(".product-price").innerHTML=`${option.price == null ? "Consulte" : money(option.price)}<small> / ${escapeHtml(option.unit)}</small>`;button.dataset.option=option.id;button.disabled=false;button.title="Adicionar ao carrinho";});
productGrid.addEventListener("click",e=>{const btn=e.target.closest("[data-add]");if(btn && !btn.disabled){addToCart(btn.dataset.add,btn.dataset.option || "");btn.textContent="✓";setTimeout(()=>btn.textContent="+",700)}});
document.getElementById("filterRow").addEventListener("click",e=>{const btn=e.target.closest("[data-filter]");if(!btn)return;activeFilter=btn.dataset.filter;productsDisplayLimit=20;document.querySelectorAll(".filter-chip").forEach(b=>b.classList.toggle("active",b===btn));renderProducts()});
document.getElementById("productSearch").addEventListener("input",()=>{productsDisplayLimit=20;renderProducts()});
document.getElementById("showMoreProducts")?.addEventListener("click",()=>{productsDisplayLimit+=20;renderProducts()});
document.querySelectorAll(".category-bubble[data-category]").forEach(btn=>btn.addEventListener("click",()=>{activeFilter=btn.dataset.category;productsDisplayLimit=20;document.querySelectorAll(".filter-chip").forEach(b=>b.classList.toggle("active",b.dataset.filter===activeFilter));document.getElementById("produtos").scrollIntoView({behavior:"smooth"});renderProducts()}));
document.getElementById("cartItems").addEventListener("click",e=>{const btn=e.target.closest("[data-qty]");if(btn)changeQty(btn.dataset.qty,Number(btn.dataset.delta),btn.dataset.option || "default")});
document.getElementById("openCart").addEventListener("click",openCart);
document.getElementById("closeCart").addEventListener("click",closeCart);
document.getElementById("cartOverlay").addEventListener("click",closeCart);
document.getElementById("checkoutButton").addEventListener("click",()=>{
  closeCart();
  document.getElementById("checkoutModal").classList.add("show");
  renderCart();
  const data=checkoutAddressData();
  if(cart.length&&!deliveryQuoteIsCurrent()&&data.endereco&&data.numero&&data.bairro&&data.cep.length===8) calculateDeliveryQuote();
});
document.getElementById("closeCheckout").addEventListener("click",()=>document.getElementById("checkoutModal").classList.remove("show"));
document.getElementById("calculateDeliveryButton")?.addEventListener("click",()=>calculateDeliveryQuote());
let deliveryQuoteTimer=null;
["endereco","numero","bairro","cep"].forEach(name=>{
  const field=document.querySelector(`#checkoutForm [name="${name}"]`);
  if(!field) return;
  field.addEventListener("input",()=>{
    invalidateDeliveryQuote();
    renderCart();
    clearTimeout(deliveryQuoteTimer);
    const data=checkoutAddressData();
    if(cart.length&&data.endereco&&data.numero&&data.bairro&&data.cep.length===8){
      deliveryQuoteTimer=setTimeout(()=>calculateDeliveryQuote(),700);
    }
  });
});
document.getElementById("checkoutModal").addEventListener("click",e=>{if(e.target.id==="checkoutModal")e.currentTarget.classList.remove("show")});
async function copyOrderMessage(message){
  if(navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(message); return true; }
  const helper=document.createElement("textarea"); helper.value=message; helper.setAttribute("readonly","");
  helper.style.position="fixed"; helper.style.opacity="0"; document.body.appendChild(helper); helper.select();
  const copied=document.execCommand("copy"); helper.remove(); if(!copied) throw new Error("Não foi possível copiar o pedido."); return true;
}
let pendingOrderData = null;
let pendingOrderNumber = null;
const checkoutModal = document.getElementById("checkoutModal");
const sendChoiceModal = document.getElementById("sendChoiceModal");

async function sendPendingOrder(channel) {
  if (!pendingOrderData) return;
  const data = pendingOrderData;
  const body = channel === "email" ? buildOrderEmailMessage(data) : buildOrderMessage(data);

  if (channel === "email") {
    const button = document.getElementById("sendByEmail");
    const receiver = "comprae.shopper@gmail.com";
    const subject = `Novo pedido CompraÊ - ${data.nome || "Cliente"}`;
    const mailto = `mailto:${receiver}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    // Abre o aplicativo de e-mail configurado no dispositivo do cliente.
    // O site não consegue confirmar se o cliente realmente tocou em Enviar.
    button.querySelector(".send-channel-copy small").textContent = "Abrindo seu aplicativo de e-mail...";
    document.getElementById("copyOrderFeedback").textContent = "Confira o pedido e toque em Enviar. Depois, aguarde a confirmação e os dados Pix pelo contato informado.";
    document.getElementById("saveCartReturn").hidden = false;
    window.location.href = mailto;
    return;
  }

  if (channel === "instagram") {
    try {
      await copyOrderMessage(body);
      document.getElementById("copyOrderFeedback").textContent = "Pedido organizado e copiado! Cole no Instagram e envie. Aguarde a confirmação e os dados Pix pelo contato informado.";
      document.getElementById("saveCartReturn").hidden = false;
      window.open("https://www.instagram.com/comprae.arcoverde/?hl=pt-br", "_blank", "noopener,noreferrer");
    } catch (error) {
      alert("Não foi possível copiar o pedido automaticamente. Use o botão Copiar pedido e tente novamente.");
    }
  }
}

document.getElementById("checkoutForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!cart.length) return;
  const form = e.currentTarget;
  if (!form.reportValidity()) return;
  pendingOrderData = Object.fromEntries(new FormData(form).entries());
  const phoneDigits=String(pendingOrderData.telefone||"").replace(/\D/g,"").replace(/^55(?=\d{10,11}$)/,"");
  const cepDigits=String(pendingOrderData.cep||"").replace(/\D/g,"");
  if(phoneDigits.length<10||phoneDigits.length>11){alert("Confira o telefone: informe DDD + número (10 ou 11 dígitos).");return;}
  if(cepDigits.length!==8){alert("Confira o CEP: ele deve ter 8 dígitos.");return;}
  pendingOrderData.cep=cepDigits.replace(/^(\d{5})(\d{3})$/,"$1-$2");
  if(!deliveryQuoteIsCurrent()){
    await calculateDeliveryQuote();
    if(!deliveryQuoteIsCurrent()&&deliveryQuoteErrorCode==="ADDRESS_NOT_FOUND"){
      alert("Não localizei esse endereço. Confira rua, número, bairro e CEP antes de enviar.");
      return;
    }
  }
  let nextOrder = 125;
  try{ nextOrder = (Number(localStorage.getItem("compraeLastOrderNumber")) || 124) + 1; localStorage.setItem("compraeLastOrderNumber", String(nextOrder)); }catch(_){}
  pendingOrderNumber = String(nextOrder).padStart(6, "0");
  checkoutModal.classList.remove("show");
  sendChoiceModal.classList.add("show");
});

document.getElementById("sendByEmail").addEventListener("click", () => sendPendingOrder("email"));
document.getElementById("sendByInstagram").addEventListener("click", () => sendPendingOrder("instagram"));
document.getElementById("saveCartReturn").addEventListener("click", clearCartAfterOrder);
document.getElementById("closeSendChoice").addEventListener("click", () => {
  sendChoiceModal.classList.remove("show");
  checkoutModal.classList.add("show");
});
sendChoiceModal.addEventListener("click", e => {
  if (e.target === sendChoiceModal) {
    sendChoiceModal.classList.remove("show");
    checkoutModal.classList.add("show");
  }
});


function printCustomerOrder(format="a4"){
  if(!pendingOrderData || !cart.length) return;
  const data=pendingOrderData;
  const totals=getOrderTotals();
  const items=cart.map(item=>{
    const p=findProduct(item.id);
    if(!p) return "";
    const price=getItemPrice(p,item), unit=getItemUnit(p,item), detail=getItemDescription(p,item);
    const lineTotal=price==null ? "A confirmar" : money(price*item.qty);
    return `<tr><td>${escapePrintHtml(p.name)}<small>${escapePrintHtml(detail)} · ${escapePrintHtml(unit)}</small></td><td>${item.qty}</td><td>${price==null?"A confirmar":money(price)}</td><td>${lineTotal}</td></tr>`;
  }).join("");
  const compact=format==="58mm";
  const w=window.open("","_blank","width=520,height=760");
  if(!w){ alert("Permita pop-ups para imprimir o pedido."); return; }
  w.document.open();
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pedido ${pendingOrderNumber} — CompraÊ</title><style>
  *{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172b3d;margin:${compact?"0":"24px"};font-size:${compact?"11px":"13px"}}header{text-align:center;border-bottom:2px solid #0875bb;padding-bottom:10px;margin-bottom:12px}h1{font-size:${compact?"19px":"25px"};color:#0754a6;margin:0 0 4px}header p{margin:0;font-size:10px;letter-spacing:1px}h2{font-size:${compact?"12px":"15px"};margin:14px 0 6px;color:#0754a6}.meta,.customer{line-height:1.55}.meta{text-align:center;margin:8px 0 12px;font-weight:bold}table{width:100%;border-collapse:collapse;margin-top:7px}th,td{padding:${compact?"5px 2px":"8px 6px"};border-bottom:1px solid #d9e2ea;text-align:left;vertical-align:top;font-size:${compact?"10px":"12px"}}th{background:#edf5fb}td small{display:block;color:#64788b;font-size:9px;margin-top:3px}.totals{margin:12px 0 0 auto;width:${compact?"100%":"65%"}}.totals div{display:flex;justify-content:space-between;padding:4px 0}.grand{border-top:2px solid #0875bb;font-weight:bold;font-size:${compact?"14px":"17px"};margin-top:5px;padding-top:8px!important}.notes{white-space:pre-wrap;line-height:1.4}.footer{text-align:center;border-top:1px solid #d9e2ea;margin-top:16px;padding-top:8px;font-size:9px;color:#64788b}@page{size:${compact?"58mm auto":"A4"};margin:${compact?"3mm":"14mm"}}@media print{body{margin:0}}
  </style></head><body><header><h1>CompraÊ</h1><p>COMPRAS & ENTREGAS</p></header><div class="meta">PEDIDO Nº ${pendingOrderNumber}<br>${new Date().toLocaleString("pt-BR")}</div><h2>DADOS DO CLIENTE</h2><div class="customer"><b>Nome:</b> ${escapePrintHtml(data.nome)}<br><b>Telefone:</b> ${escapePrintHtml(data.telefone)}<br><b>Tem WhatsApp?:</b> ${escapePrintHtml(data.temWhatsapp||"Não informado")}<br><b>E-mail:</b> ${escapePrintHtml(data.email||"Não informado")}<br><b>Instagram:</b> ${escapePrintHtml(data.instagram||"Não informado")}<br><b>Endereço:</b> ${escapePrintHtml(data.endereco)}, ${escapePrintHtml(data.numero)}<br><b>CEP:</b> ${escapePrintHtml(data.cep||"Não informado")}<br><b>Bairro:</b> ${escapePrintHtml(data.bairro)}<br><b>Referência:</b> ${escapePrintHtml(data.referencia||"Não informada")}</div><h2>PRODUTOS</h2><table><thead><tr><th>Produto</th><th>Qtd.</th><th>Unit.</th><th>Total</th></tr></thead><tbody>${items}</tbody></table><div class="totals"><div><span>Produtos</span><b>${money(totals.subtotal)}</b></div><div><span>Comissão</span><b>${money(totals.commission)}</b></div><div><span>Entrega</span><b>${totals.deliveryKnown?money(totals.delivery):"A confirmar"}</b></div>${totals.deliveryKnown?`<div><span>Distância</span><b>${formatKm(deliveryQuote.totalKm)}</b></div>`:""}<div class="grand"><span>${totals.deliveryKnown?"TOTAL":"TOTAL PARCIAL"}</span><span>${money(totals.total)}</span></div></div><h2>PAGAMENTO</h2><div>${escapePrintHtml(data.pagamento)}</div><h2>OBSERVAÇÕES</h2><div class="notes">${escapePrintHtml(data.observacoes||"Nenhuma")}</div><div class="footer">CompraÊ — Você escolhe. Nós compramos. Você recebe!</div><script>window.onload=()=>setTimeout(()=>window.print(),250);<\/script></body></html>`);
  w.document.close();
}

function escapePrintHtml(value){
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function printFullCatalog(){
  const printWindow = window.open("", "_blank", "width=1100,height=800");
  if(!printWindow){ alert("Permita pop-ups para este site para imprimir o catálogo."); return; }
  const safe = value => escapePrintHtml(value == null || value === "" ? "—" : value);
  const moneyOrPending = value => value == null || value === "" ? "A confirmar" : money(value);
  const validUrl = value => typeof value === "string" && /^https?:\/\//i.test(value.trim()) ? value.trim() : "";
  const linkCell = value => { const url=validUrl(value); return url ? `<a href="${safe(url)}" target="_blank" rel="noopener">${safe(url)}</a>` : "—"; };
  const stockValue = product => {
    const value = product.stock ?? product.estoque ?? product.quantityInStock ?? product.quantidadeEstoque;
    return value == null || value === "" ? "Não informado" : `${value} ${product.stockUnit || "un."}`;
  };
  const priceFor = product => {
    if(product.weightPricing) return `Por kg: ${moneyOrPending(product.price)}<br><small>A partir de ${safe(product.weightPricing.minGrams || 40)} g</small>`;
    if(Array.isArray(product.salesOptions) && product.salesOptions.length) return product.salesOptions.map(option => `${safe(option.label || option.detail || option.unit)}: ${moneyOrPending(option.price)}`).join("<br>");
    return moneyOrPending(product.price);
  };
  const sections = [];
  const addSection = (title, subtitle, items, options={}) => {
    if(!items.length) return;
    const rows = items.map(product => {
      const supplier = product.store || product.supplier || product.vendor || product.supplierName || "";
      const price = options.price ? options.price(product) : priceFor(product);
      return `<tr><td><strong>${safe(product.name)}</strong>${supplier ? `<br><small>Fornecedor: ${safe(supplier)}</small>` : ""}</td><td>${safe(product.description || product.recommendation || "—")}</td><td>${price}</td><td>${safe(product.unit || product.weight || product.modality || "unidade")}</td><td>${safe(stockValue(product))}</td></tr>`;
    }).join("");
    sections.push(`<section><h2>${safe(title)} <small>(${items.length} produtos)</small></h2>${subtitle ? `<p class="note">${safe(subtitle)}</p>` : ""}<table><thead><tr><th>Produto / fornecedor</th><th>Descrição</th><th>Preço</th><th>Unidade</th><th>Estoque</th></tr></thead><tbody>${rows}</tbody></table></section>`);
  };
  ["Mercado", "Pet Shop", "Frutas e Hortifruti", "Farmácia"].forEach(category => addSection(category, "", products.filter(product => product.category === category)));

  let wholesaleItems=[];
  try { const node=document.getElementById("encomenda-products"); const parsed=node?JSON.parse(node.textContent||"[]"):[]; wholesaleItems=Array.isArray(parsed)?parsed.filter(i=>i&&i.example!==true):[]; }
  catch(error){ console.error("Não foi possível ler o catálogo DropAtacado.",error); }
  addSection("DropAtacado", "Preços de referência internos. Confirmar valor final, disponibilidade, quantidade mínima e prazo com o fornecedor.", wholesaleItems, {price:item => `${moneyOrPending(item.price)}<br><small>Preço de referência — confirmar</small>`});

  const readJsonCatalog = id => { try { const node=document.getElementById(id); const value=node?JSON.parse(node.textContent||"[]"):[]; return Array.isArray(value)?value.filter(i=>i&&i.example!==true):[]; } catch(error){ console.error(`Não foi possível ler ${id}.`,error); return []; } };
  const achouItems=readJsonCatalog("comprae-aprovou-products");
  addSection("CompraÊ Achou!", "Produtos selecionados e recomendados pela CompraÊ.", achouItems, {price:item => moneyOrPending(item.price)});
  const geekItems=readJsonCatalog("comprae-geek-products");
  [...new Set(geekItems.map(item=>item.category || item.categoryId || "Tecnologia"))].forEach(category => addSection(`CompraÊ GEEK — ${category}`, "", geekItems.filter(item=>(item.category || item.categoryId || "Tecnologia")===category), {price:item=>moneyOrPending(item.price)}));

  const total = products.length + wholesaleItems.length + achouItems.length + geekItems.length;
  printWindow.document.open();
  printWindow.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Catálogo completo — CompraÊ</title><style>
  *{box-sizing:border-box}body{font:10px Arial,sans-serif;color:#182b3d;margin:22px}header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0875bb;padding-bottom:12px;margin-bottom:16px}h1{font-size:22px;color:#0754a6;margin:0 0 5px}header p{margin:0;color:#65788b}header .date{text-align:right;font-size:10px;color:#65788b;line-height:1.5}h2{font-size:14px;color:#0754a6;margin:20px 0 7px}h2 small{font-size:10px;color:#718397;font-weight:normal}table{width:100%;border-collapse:collapse;margin-bottom:14px;table-layout:fixed}th,td{border:1px solid #d8e1e9;padding:6px;text-align:left;vertical-align:top;overflow-wrap:anywhere}th{background:#edf5fb;color:#17466e;font-size:9px}td{font-size:9px;line-height:1.4}td small{font-size:8px;color:#64788b}td a{color:#0754a6;text-decoration:underline;overflow-wrap:anywhere}.note{background:#f3f7fb;border-left:3px solid #0875bb;padding:7px 9px;color:#52677b}tr{break-inside:avoid}section{break-inside:auto}footer{border-top:1px solid #d8e1e9;margin-top:20px;padding-top:8px;color:#718397;font-size:9px}@page{size:A4 landscape;margin:10mm}@media print{body{margin:0}a{color:#0754a6}}
  </style></head><body><header><div><h1>CompraÊ — Catálogo Completo de Produtos</h1><p>Todos os catálogos, sessões e categorias cadastrados no site</p></div><div class="date">Emitido em ${new Date().toLocaleString("pt-BR")}<br><strong>${total} produtos cadastrados</strong></div></header>${sections.join("") || "<p>Nenhum produto cadastrado.</p>"}<footer>CompraÊ — Você escolhe. Nós compramos. Você recebe! | Documento interno para consulta.</footer><script>window.onload=()=>window.print();<\/script></body></html>`);
  printWindow.document.close();
}

// Catálogo CompraÊ GEEK — categorias e produtos editáveis no index.html.
(function renderCompraeGeek(){
  const grid = document.getElementById('geekProductGrid');
  const filters = document.getElementById('geekCategoryFilters');
  const empty = document.getElementById('geekEmpty');
  const source = document.getElementById('comprae-geek-products');
  if (!grid || !filters || !empty || !source) return;
  const categories = [
    {id:'computadores',icon:'🖥️',name:'Computadores',description:'PCs, notebooks e desktops'},
    {id:'hardware',icon:'⚙️',name:'Hardware',description:'Processadores, placas-mãe, memória RAM e SSD'},
    {id:'pc-gamer',icon:'🎮',name:'PC Gamer',description:'Computadores e configurações gamer'},
    {id:'perifericos',icon:'⌨️',name:'Periféricos',description:'Teclados, mouses, headsets e monitores'},
    {id:'games',icon:'🕹️',name:'Games',description:'Jogos, consoles e acessórios'},
    {id:'geek',icon:'🤓',name:'Geek',description:'Gadgets, colecionáveis e produtos geek'},
    {id:'tecnologia',icon:'🌐',name:'Tecnologia',description:'Novidades e dispositivos tecnológicos'},
    {id:'inteligencia-artificial',icon:'🤖',name:'Inteligência Artificial',description:'Ferramentas e produtos de IA'},
    {id:'mobile',icon:'📱',name:'Mobile',description:'Celulares, tablets e smartwatches'},
    {id:'componentes',icon:'🔌',name:'Componentes',description:'Cabos, fontes, adaptadores e conectividade'},
    {id:'realidade-virtual',icon:'🥽',name:'Realidade Virtual',description:'Óculos VR e acessórios'}
  ];
  const safe = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  let products = [];
  try { products = JSON.parse(source.textContent || '[]'); } catch (error) { console.error('Confira o JSON CompraÊ GEEK.', error); }
  if (!Array.isArray(products)) products = [];
  products = products.filter(p => p && p.example !== true); // exemplos não vão para a vitrine
  let active = 'Todas';
  let searchTerm = '';
  const searchInput = document.getElementById('geekSearch');
  searchInput?.addEventListener('input', () => { searchTerm = searchInput.value.trim().toLocaleLowerCase('pt-BR'); renderProducts(); });
  function render(){
    filters.innerHTML = `<button type="button" class="geek-filter is-active" data-filter="Todas">✨ Todas</button>` + categories.map(c => `<button type="button" class="geek-filter" data-filter="${c.id}">${c.icon} ${c.name}</button>`).join('');
    filters.querySelectorAll('button').forEach(button => {
      button.classList.toggle('is-active', button.dataset.filter === active);
      button.addEventListener('click', () => { active = button.dataset.filter; renderProducts(); });
    });
    renderProducts();
  }
  function renderProducts(){
    filters.querySelectorAll('button').forEach(button => button.classList.toggle('is-active', button.dataset.filter === active));
    const visible = products.filter(p => {
      const categoryMatch = active === 'Todas' || p.categoryId === active || categories.find(c => c.name === p.category)?.id === active;
      const textMatch = !searchTerm || [p.name, p.description, p.category, p.brand].some(value => String(value || '').toLocaleLowerCase('pt-BR').includes(searchTerm));
      return categoryMatch && textMatch;
    });
    empty.hidden = visible.length > 0;
    if (!visible.length) { empty.querySelector('strong').textContent = searchTerm ? 'Nenhum produto encontrado.' : 'Nenhum produto nesta categoria.'; empty.querySelector('p').textContent = searchTerm ? 'Tente outro nome ou termo de busca.' : 'Novidades em breve.'; }
    grid.innerHTML = visible.map(p => {
      const cat = categories.find(c => c.id === p.categoryId || c.name === p.category) || {};
      const image = typeof p.image === 'string' && p.image.trim() ? `<img src="${safe(p.image)}" alt="${safe(p.name)}" loading="lazy">` : `<span aria-hidden="true">${safe(p.icon || cat.icon || '💻')}</span>`;
      const price = p.price !== undefined && p.price !== null && Number.isFinite(Number(p.price)) ? `<div class="geek-card-price">${Number(p.price).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}<small>Preço ilustrativo</small></div>` : '<div class="geek-card-price">Consulte o preço</div>';
      const url = typeof p.productUrl === 'string' && /^https?:\/\//i.test(p.productUrl) ? `<a class="button button-secondary" href="${safe(p.productUrl)}" target="_blank" rel="noopener noreferrer">Ver produto ↗</a>` : '';
      const addButton = `<button class="button button-primary catalog-add-button" type="button" data-add-catalog="${safe(p.id)}">＋ Adicionar ao carrinho</button>`;
      const videoUrl = typeof p.video === 'string' && /^https?:\/\//i.test(p.video) ? p.video : '';
      let videoHtml = '';
      if (videoUrl) {
        const youtube = videoUrl.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
        if (youtube) videoHtml = `<div class="geek-card-video"><iframe src="https://www.youtube-nocookie.com/embed/${youtube[1]}" title="Vídeo do produto: ${safe(p.name || 'GEEK')}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
        else if (/\.(mp4|webm)(?:[?#].*)?$/i.test(videoUrl)) videoHtml = `<div class="geek-card-video"><video controls preload="metadata" playsinline><source src="${safe(videoUrl)}"></video></div>`;
      }
      return `<article class="geek-product-card"><div class="geek-product-image">${image}</div>${videoHtml}<div class="geek-product-body"><span class="geek-product-category">${safe(cat.name || p.category || 'GEEK')}</span><h4>${safe(p.name || 'Produto GEEK')}</h4><p>${safe(p.description || '')}</p>${price}${addButton}${url}</div></article>`;
    }).join('');
  }
  render();
})();

// Vitrine CompraÊ Achou! — catálogo independente da loja e do DropAtacado.
(function renderCompraeAprovou(){
  const grid = document.getElementById('aprovouGrid');
  const empty = document.getElementById('aprovouEmpty');
  const source = document.getElementById('comprae-aprovou-products');
  if (!grid || !empty || !source) return;
  let products = [];
  try { products = JSON.parse(source.textContent || '[]'); } catch (error) { console.error('Confira o JSON CompraÊ Achou!.', error); }
  if (!Array.isArray(products)) products = [];
  products = products.filter(p => p && p.example !== true); // exemplos não vão para a vitrine
  if (products.length === 0) { empty.hidden = false; return; }
  const safeText = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const searchInput = document.getElementById('aprovouSearch');
  let searchTerm = '';
  function renderProducts(){
  const visible = products.filter(product => !searchTerm || [product.name, product.description, product.recommendation].some(value => String(value || '').toLocaleLowerCase('pt-BR').includes(searchTerm)));
  empty.hidden = visible.length > 0;
  if (!visible.length) { empty.querySelector('strong').textContent = searchTerm ? 'Nenhum produto encontrado.' : 'Estamos garimpando bons achadinhos!'; empty.querySelector('p').textContent = 'Tente outro nome ou termo de busca.'; }
  grid.innerHTML = visible.map(product => {
    const image = safeText(product.image || '');
    const name = safeText(product.name || 'Achadinho CompraÊ');
    const description = safeText(product.description || 'Produto selecionado pela CompraÊ.');
    const recommendation = safeText(product.recommendation || '');
    const price = Number(product.price);
    const priceHtml = product.price !== undefined && product.price !== null && Number.isFinite(price) ? `<div class="aprovou-card-price">${price.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</div>` : '';
    const tested = product.tested === true;
    const link = typeof product.productUrl === 'string' && /^https?:\/\//i.test(product.productUrl) ? product.productUrl : '';
    const action = link ? `<a class="button button-secondary" href="${safeText(link)}" target="_blank" rel="noopener noreferrer">Ver produto ↗</a>` : '';
    const addButton = `<button class="button button-primary catalog-add-button" type="button" data-add-catalog="${safeText(product.id)}">＋ Adicionar ao carrinho</button>`;
    const videoUrl = typeof product.video === 'string' && /^https?:\/\//i.test(product.video) ? product.video : '';
    let videoHtml = '';
    if (videoUrl) {
      const youtube = videoUrl.match(/(?:youtube\.com\/(?:watch\?.*v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
      if (youtube) videoHtml = `<div class="aprovou-card-video"><iframe src="https://www.youtube-nocookie.com/embed/${youtube[1]}" title="Vídeo do produto: ${name}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>`;
      else if (/\.(mp4|webm)(?:[?#].*)?$/i.test(videoUrl)) videoHtml = `<div class="aprovou-card-video"><video controls preload="metadata" playsinline><source src="${safeText(videoUrl)}"></video></div>`;
    }
    const testedBadge = tested ? '<span class="aprovou-card-badge">✓ TESTADO E APROVADO</span>' : '';
    const recommendationHtml = recommendation ? `<p><strong>${recommendation}</strong></p>` : '';
    return `<article class="aprovou-card"><div class="aprovou-card-image">${image ? `<img src="${image}" alt="${name}" loading="lazy">` : '<span aria-hidden="true">🛍️</span>'}</div>${videoHtml}<div class="aprovou-card-body">${testedBadge}<h4>${name}</h4><p>${description}</p>${priceHtml}${recommendationHtml}${addButton}${action}</div></article>`;
  }).join('');
  }
  searchInput?.addEventListener('input', () => { searchTerm = searchInput.value.trim().toLocaleLowerCase('pt-BR'); renderProducts(); });
  renderProducts();
})();

const menuToggle=document.getElementById("menuToggle");
const mainNav=document.getElementById("mainNav");
function setMainMenu(open){
  mainNav.classList.toggle("open",open);
  menuToggle.setAttribute("aria-expanded",String(open));
  menuToggle.setAttribute("aria-label",open?"Fechar menu":"Abrir menu");
  menuToggle.textContent=open?"×":"☰";
}
menuToggle.addEventListener("click",()=>setMainMenu(!mainNav.classList.contains("open")));
document.querySelectorAll(".main-nav a, .footer-nav a").forEach(a=>a.addEventListener("click",()=>setMainMenu(false)));
document.addEventListener("keydown",event=>{if(event.key==="Escape")setMainMenu(false)});
document.addEventListener("click",event=>{if(mainNav.classList.contains("open")&&!mainNav.contains(event.target)&&!menuToggle.contains(event.target))setMainMenu(false)});
document.getElementById("year").textContent=new Date().getFullYear();
const backToTopButton = document.getElementById("backToTop");
if (backToTopButton) {
  const footer = document.querySelector(".site-footer");
  const updateBackToTop = () => {
    const footerVisible = footer && footer.getBoundingClientRect().top < window.innerHeight;
    backToTopButton.hidden = window.scrollY < 320 || Boolean(footerVisible);
  };
  backToTopButton.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  window.addEventListener("scroll", updateBackToTop, { passive: true });
  window.addEventListener("resize", updateBackToTop);
  updateBackToTop();
}
renderProducts();renderCart();

document.getElementById("printCatalogButton")?.addEventListener("click", printFullCatalog);