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


let cart = JSON.parse(localStorage.getItem("comprae-cart") || "[]");
let activeFilter = "Todos";

const money = value => Number(value || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const productGrid = document.getElementById("productGrid");

function saveCart(){ localStorage.setItem("comprae-cart",JSON.stringify(cart)); }
function renderProducts(){
  const term = document.getElementById("productSearch").value.trim().toLowerCase();
  const visible = products.filter(p => (activeFilter==="Todos" || p.category===activeFilter) && (p.name.toLowerCase().includes(term) || p.category.toLowerCase().includes(term)));
  productGrid.innerHTML = visible.length ? visible.map(p => {
    const options = p.salesOptions || [];
    const firstOption = options[0];
    const isWeight = Boolean(p.weightPricing);
    const shownPrice = options.length || isWeight ? null : p.price;
    return `
    <article class="product-card">
      <div class="product-visual"><span class="product-category">${p.category}</span>${p.image ? `<img src="${p.image}" alt="${p.name}" loading="lazy" data-preview="${p.image}" data-product-name="${p.name}" tabindex="0" role="button" aria-label="Ampliar foto de ${p.name}" title="Clique para ampliar a foto">` : p.icon || ""}</div>
      <div class="product-info"><h3>${p.name}</h3><p>${p.description}</p>
        ${isWeight ? `<label class="sale-option-label" for="weight-mode-${p.id}">Como deseja comprar?</label><select class="sale-option-select" id="weight-mode-${p.id}" data-weight-mode="${p.id}" required><option value="" selected disabled>Selecione uma opção</option><option value="100">100 g</option><option value="1000">1 kg</option><option value="livre">Livre — escolha a partir de 40 g</option></select><input class="sale-option-select weight-grams-input" id="grams-${p.id}" data-weight-grams="${p.id}" type="number" min="${p.weightPricing.minGrams}" max="${p.weightPricing.maxGrams}" step="${p.weightPricing.stepGrams}" value="${p.weightPricing.minGrams}" inputmode="numeric" hidden><small class="product-unit" data-weight-help="${p.id}">Preço por kg: ${money(p.price)}. Selecione uma opção.</small>` : options.length ? `<label class="sale-option-label" for="sale-${p.id}">Como deseja comprar?</label><select class="sale-option-select" id="sale-${p.id}" data-sale-option="${p.id}" required><option value="" selected disabled>Selecione uma opção</option>${options.map(o=>`<option value="${o.id}">${o.label} — ${o.price == null ? "Consulte preço" : money(o.price)}</option>`).join("")}</select><small class="product-unit">Escolha uma modalidade para continuar.</small>` : `<small class="product-unit">${p.weight || ""}${p.unit ? ` · Venda por ${p.unit}` : ""}</small>`}
        <div class="product-bottom"><strong class="product-price">${isWeight ? "Selecione o peso" : shownPrice == null ? "Consulte" : money(shownPrice)}${isWeight ? "" : options.length ? `<small> / ${firstOption.unit}</small>` : ""}</strong><button class="add-button" data-add="${p.id}" data-option="" ${options.length || isWeight ? "disabled" : ""} aria-label="Adicionar ${p.name}" title="${options.length || isWeight ? "Selecione como deseja comprar" : "Adicionar ao carrinho"}">+</button></div>
      </div>
    </article>`;
  }).join("") : `<p class="muted">Nenhum produto encontrado.</p>`;
}
function getSelectedOption(productId){
  const select=document.querySelector(`[data-sale-option="${productId}"]`);
  const p=products.find(product=>product.id===productId);
  return p && p.salesOptions ? p.salesOptions.find(option=>option.id===(select ? select.value : p.salesOptions[0].id)) : null;
}
function addToCart(id, optionId="", grams=null){
  const p=products.find(product=>product.id===id);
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
  const found=cart.find(item=>item.id===id && (item.optionId || "default")===key);
  if(found) found.qty++; else cart.push({id,optionId:key,grams: p && p.weightPricing ? grams : null,qty:1});
  saveCart(); renderCart();
}
function changeQty(id,delta,optionId="default"){
  const item=cart.find(i=>i.id===id && (i.optionId || "default")===optionId); if(!item)return;
  item.qty+=delta; if(item.qty<=0) cart=cart.filter(i=>!(i.id===id && (i.optionId || "default")===optionId));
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
  if(p.weightPricing) return `${Number(item.grams || (item.optionId === "kg" ? 1000 : item.optionId === "100g" ? 100 : p.weightPricing.minGrams))} gramas`;
  if(p.salesOptions){const option=p.salesOptions.find(o=>o.id===(item.optionId || p.salesOptions[0].id));return option ? option.detail : "";}
  return p.weight || p.unit || "unidade";
}
function getSubtotal(){return cart.reduce((sum,item)=>{const p=products.find(p=>Number(p.id)===Number(item.id));const price=p ? getItemPrice(p,item) : null;return sum+(price != null ? price*item.qty : 0)},0)}
// Regra comercial CompraÊ: comissão por faixa e entrega fixa por pedido.
function getCommission(subtotal){
  if(subtotal >= 100) return 10;
  if(subtotal >= 50) return 8;
  if(subtotal >= 25) return 5;
  return subtotal > 0 ? 2.50 : 0;
}
const DELIVERY_FEE = 5;
function getOrderTotals(){const subtotal=getSubtotal();const commission=getCommission(subtotal);const delivery=cart.length ? DELIVERY_FEE : 0;return {subtotal,commission,delivery,total:subtotal+commission+delivery};}
function renderCart(){
  const count=cart.reduce((sum,item)=>sum+item.qty,0);
  document.getElementById("cartCount").textContent=count;
  const totals=getOrderTotals();
  document.getElementById("cartSubtotal").textContent=money(totals.subtotal);
  document.getElementById("cartCommission").textContent=money(totals.commission);
  document.getElementById("cartDelivery").textContent=money(totals.delivery);
  document.getElementById("cartGrandTotal").textContent=money(totals.total);
  document.getElementById("checkoutSubtotal").textContent=money(totals.subtotal);
  document.getElementById("checkoutCommission").textContent=money(totals.commission);
  document.getElementById("checkoutDelivery").textContent=money(totals.delivery);
  document.getElementById("checkoutTotal").textContent=money(totals.total);
  document.getElementById("checkoutButton").disabled=count===0;
  const container=document.getElementById("cartItems");
  if(!cart.length){container.innerHTML='<div class="empty-cart"><span>🛒</span><strong>Seu carrinho está vazio</strong><p>Adicione produtos para começar.</p></div>';return;}
  container.innerHTML=cart.map(item=>{
    const p=products.find(p=>Number(p.id)===Number(item.id)); if(!p)return "";
    const price=getItemPrice(p,item), unit=getItemUnit(p,item), detail=getItemDescription(p,item);
    const optionKey=item.optionId || "default";
    return `<div class="cart-line"><div class="cart-line-icon">🛒</div><div><strong>${p.name}</strong><small>${detail} · ${price == null ? "Preço a confirmar" : `${money(price)} / ${unit}`}</small><div class="qty-controls"><button data-qty="${p.id}" data-option="${optionKey}" data-delta="-1">−</button><b>${item.qty}</b><button data-qty="${p.id}" data-option="${optionKey}" data-delta="1">+</button></div></div><strong class="cart-line-total">${price == null ? "A confirmar" : money(price*item.qty)}</strong></div>`;
  }).join("");
}
function openCart(){document.getElementById("cartDrawer").classList.add("open");document.getElementById("cartOverlay").classList.add("show");document.getElementById("cartDrawer").setAttribute("aria-hidden","false")}
function closeCart(){document.getElementById("cartDrawer").classList.remove("open");document.getElementById("cartOverlay").classList.remove("show");document.getElementById("cartDrawer").setAttribute("aria-hidden","true")}
function clearCartAfterOrder(){
  cart=[];
  saveCart();
  renderCart();
  pendingOrderData=null;
  document.getElementById("saveCartReturn").hidden=true;
  sendChoiceModal.classList.remove("show");
  checkoutModal.classList.remove("show");
  document.getElementById("copyOrderFeedback").textContent="Carrinho guardado e esvaziado com sucesso!";
  window.scrollTo({top:0,behavior:"smooth"});
}
function buildOrderMessage(data){
  const lines=cart.map(item=>{
    const p=products.find(product=>Number(product.id)===Number(item.id));
    if(!p) return "";
    const price=getItemPrice(p,item), unit=getItemUnit(p,item), detail=getItemDescription(p,item);
    return price == null ? `- ${p.name} (${detail} / ${unit}) | Quantidade: ${item.qty} | Preço a confirmar` : `- ${p.name} (${detail} / ${unit}) | ${item.qty} x ${money(price)} = ${money(price*item.qty)}`;
  }).filter(Boolean).join("\n");

  return [
    "NOVO PEDIDO — COMPRAÊ",
    "",
    `Cliente: ${data.nome}`,
    `WhatsApp: ${data.telefone}`,
    `E-mail: ${data.email || "Não informado"}`,
    `Endereço: ${data.endereco}, ${data.numero} — ${data.bairro}`,
    `Ponto de referência: ${data.referencia || "Não informado"}`,
    "",
    "PRODUTOS",
    lines,
    "",
    `Valor dos produtos: ${money(getOrderTotals().subtotal)}`,
    `Comissão CompraÊ: ${money(getOrderTotals().commission)}`,
    `Taxa de entrega: ${money(getOrderTotals().delivery)}`,
    `Forma de pagamento: ${data.pagamento}`,
    `Observações: ${data.observacoes || "Nenhuma"}`,
    "",
    `TOTAL DO PEDIDO: ${money(getOrderTotals().total)}`,
    "",
    "Aguardar confirmação da equipe CompraÊ."
  ].join("\n");
}

function buildApiOrder(data) {
  const items = cart.map(item => {
    const product = products.find(p => Number(p.id) === Number(item.id));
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
  return { ...data, items, ...getOrderTotals() };
}

// Visualização ampliada: clique/toque na foto para abrir em tamanho maior.
const imageViewer = document.createElement("div");
imageViewer.className = "image-viewer";
imageViewer.id = "imageViewer";
imageViewer.setAttribute("role", "dialog");
imageViewer.setAttribute("aria-modal", "true");
imageViewer.setAttribute("aria-label", "Foto ampliada do produto");
imageViewer.innerHTML = `
  <button class="image-viewer-close" type="button" aria-label="Fechar foto ampliada">&times;</button>
  <figure class="image-viewer-figure">
    <img class="image-viewer-photo" src="" alt="">
    <figcaption class="image-viewer-caption"></figcaption>
  </figure>`;
document.body.appendChild(imageViewer);
const viewerPhoto = imageViewer.querySelector(".image-viewer-photo");
const viewerCaption = imageViewer.querySelector(".image-viewer-caption");
function openImageViewer(image, name) {
  viewerPhoto.src = image;
  viewerPhoto.alt = name;
  viewerCaption.textContent = name;
  imageViewer.classList.add("show");
  document.body.classList.add("image-viewer-open");
  imageViewer.querySelector(".image-viewer-close").focus();
}
function closeImageViewer() {
  imageViewer.classList.remove("show");
  document.body.classList.remove("image-viewer-open");
  viewerPhoto.src = "";
}
productGrid.addEventListener("click", e => {
  const photo = e.target.closest("img[data-preview]");
  if (photo) openImageViewer(photo.dataset.preview, photo.dataset.productName);
});
productGrid.addEventListener("keydown", e => {
  const photo = e.target.closest("img[data-preview]");
  if (photo && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openImageViewer(photo.dataset.preview, photo.dataset.productName); }
});
imageViewer.addEventListener("click", e => {
  if (e.target === imageViewer || e.target.closest(".image-viewer-close")) closeImageViewer();
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && imageViewer.classList.contains("show")) closeImageViewer(); });

function updateWeightPrice(productId, grams){const p=products.find(product=>product.id===Number(productId));const select=document.querySelector(`[data-weight-mode="${productId}"]`);const card=select?.closest(".product-info");if(!p||!card)return;const price=card.querySelector(".product-price");const help=card.querySelector(`[data-weight-help="${productId}"]`);if(Number.isInteger(grams)&&grams>=p.weightPricing.minGrams&&grams<=p.weightPricing.maxGrams){price.innerHTML=`${money(p.price*grams/1000)}<small> / ${grams} g</small>`;if(help)help.textContent=`${grams} g · ${money(p.price)} por kg`; }else{price.textContent="Peso inválido";}}
productGrid.addEventListener("input",e=>{const input=e.target.closest("[data-weight-grams]");if(!input)return;const grams=Number(input.value);const p=products.find(product=>product.id===Number(input.dataset.weightGrams));if(!p)return;if(Number.isInteger(grams)&&grams>=p.weightPricing.minGrams&&grams<=p.weightPricing.maxGrams){input.setCustomValidity("");updateWeightPrice(input.dataset.weightGrams,grams);}else{input.setCustomValidity(`Escolha de ${p.weightPricing.minGrams} g a ${p.weightPricing.maxGrams} g.`);input.closest(".product-info").querySelector(".product-price").textContent="Peso inválido";}});
productGrid.addEventListener("change",e=>{const weightSelect=e.target.closest("[data-weight-mode]");if(weightSelect){const id=weightSelect.dataset.weightMode;const input=document.querySelector(`[data-weight-grams="${id}"]`);const button=weightSelect.closest(".product-info").querySelector("[data-add]");if(weightSelect.value==="livre"){input.hidden=false;input.value=40;updateWeightPrice(id,40);}else{input.hidden=true;input.value=weightSelect.value;updateWeightPrice(id,Number(weightSelect.value));}button.disabled=false;button.title="Adicionar ao carrinho";return;}const select=e.target.closest("[data-sale-option]");if(!select)return;const p=products.find(product=>product.id===Number(select.dataset.saleOption));const option=p.salesOptions.find(o=>o.id===select.value);const card=select.closest(".product-info");const button=card.querySelector("[data-add]");if(!option){button.disabled=true;button.dataset.option="";return;}card.querySelector(".product-unit").textContent=option.detail || option.label;card.querySelector(".product-price").innerHTML=`${option.price == null ? "Consulte" : money(option.price)}<small> / ${option.unit}</small>`;button.dataset.option=option.id;button.disabled=false;button.title="Adicionar ao carrinho";});
productGrid.addEventListener("click",e=>{const btn=e.target.closest("[data-add]");if(btn && !btn.disabled){addToCart(Number(btn.dataset.add),btn.dataset.option || "");btn.textContent="✓";setTimeout(()=>btn.textContent="+",700)}});
document.getElementById("filterRow").addEventListener("click",e=>{const btn=e.target.closest("[data-filter]");if(!btn)return;activeFilter=btn.dataset.filter;document.querySelectorAll(".filter-chip").forEach(b=>b.classList.toggle("active",b===btn));renderProducts()});
document.getElementById("productSearch").addEventListener("input",renderProducts);
document.querySelectorAll(".category-bubble[data-category]").forEach(btn=>btn.addEventListener("click",()=>{activeFilter=btn.dataset.category;document.querySelectorAll(".filter-chip").forEach(b=>b.classList.toggle("active",b.dataset.filter===activeFilter));document.getElementById("produtos").scrollIntoView({behavior:"smooth"});renderProducts()}));
document.getElementById("cartItems").addEventListener("click",e=>{const btn=e.target.closest("[data-qty]");if(btn)changeQty(Number(btn.dataset.qty),Number(btn.dataset.delta),btn.dataset.option || "default")});
document.getElementById("openCart").addEventListener("click",openCart);
document.getElementById("closeCart").addEventListener("click",closeCart);
document.getElementById("cartOverlay").addEventListener("click",closeCart);
document.getElementById("checkoutButton").addEventListener("click",()=>{closeCart();document.getElementById("checkoutModal").classList.add("show")});
document.getElementById("closeCheckout").addEventListener("click",()=>document.getElementById("checkoutModal").classList.remove("show"));
document.getElementById("checkoutModal").addEventListener("click",e=>{if(e.target.id==="checkoutModal")e.currentTarget.classList.remove("show")});
async function copyOrderMessage(message){
  if(navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(message); return true; }
  const helper=document.createElement("textarea"); helper.value=message; helper.setAttribute("readonly","");
  helper.style.position="fixed"; helper.style.opacity="0"; document.body.appendChild(helper); helper.select();
  const copied=document.execCommand("copy"); helper.remove(); if(!copied) throw new Error("Não foi possível copiar o pedido."); return true;
}
let pendingOrderData = null;
const checkoutModal = document.getElementById("checkoutModal");
const sendChoiceModal = document.getElementById("sendChoiceModal");

async function sendPendingOrder(channel) {
  if (!pendingOrderData) return;
  const data = pendingOrderData;
  const body = buildOrderMessage(data);

  if (channel === "email") {
    const button = document.getElementById("sendByEmail");
    button.disabled = true;
    button.querySelector(".send-channel-copy small").textContent = "Enviando pedido e gerando PDFs...";
    try {
      const response = await fetch("/api/order-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildApiOrder(data))
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Não foi possível enviar o pedido.");
      button.querySelector(".send-channel-copy small").textContent = `Pedido ${result.orderId} enviado com PDFs A4 e 58 mm.`;
      document.getElementById("saveCartReturn").hidden = false;
      alert(`Pedido enviado para ${ORDER_RECEIVER_EMAIL}! Os PDFs A4 e 58 mm estão anexados para impressão.`);
    } catch (error) {
      button.querySelector(".send-channel-copy small").textContent = "Não foi possível enviar automaticamente. Tente novamente.";
      alert(`${error.message} Verifique se a API de e-mail está configurada no GitHub Pages/Cloudflare Pages.`);
    } finally {
      button.disabled = false;
    }
    return;
  }

  if (channel === "instagram") {
    try {
      await copyOrderMessage(body);
      document.getElementById("copyOrderFeedback").textContent = "Pedido copiado! Cole na conversa do Instagram e envie. Depois, clique em Guardar carrinho e voltar ao site.";
      document.getElementById("saveCartReturn").hidden = false;
      window.open("https://www.instagram.com/comprae.arcoverde/?hl=pt-br", "_blank", "noopener,noreferrer");
    } catch (error) {
      alert("Não foi possível copiar o pedido automaticamente. Use o botão Copiar pedido e tente novamente.");
    }
  }
}

document.getElementById("checkoutForm").addEventListener("submit", e => {
  e.preventDefault();
  if (!cart.length) return;
  const form = e.currentTarget;
  if (!form.reportValidity()) return;
  pendingOrderData = Object.fromEntries(new FormData(form).entries());
  checkoutModal.classList.remove("show");
  sendChoiceModal.classList.add("show");
});

document.getElementById("copyOrderButton").addEventListener("click", async () => {
  if (!pendingOrderData) return;
  try {
    await copyOrderMessage(buildOrderMessage(pendingOrderData));
    document.getElementById("copyOrderFeedback").textContent = "Pedido copiado com sucesso!";
  } catch (error) {
    document.getElementById("copyOrderFeedback").textContent = "Não foi possível copiar. Tente novamente.";
  }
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


function escapePrintHtml(value){
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function printFullCatalog(){
  const printWindow = window.open("", "_blank", "width=1000,height=750");
  if(!printWindow){
    alert("O navegador bloqueou a janela de impressão. Permita pop-ups para este site e tente novamente.");
    return;
  }
  const categories = ["Mercado", "Pet Shop", "Frutas e Hortifruti", "Farmácia"];
  const rows = categories.map(category => {
    const items = products.filter(product => product.category === category);
    if(!items.length) return "";
    const productRows = items.map(product => {
      let priceText = product.price == null ? "Consulte" : money(product.price);
      let unitText = product.unit || product.weight || "unidade";
      if(product.weightPricing){
        unitText = "kg (venda a partir de 40 g; opções 100 g, 1 kg e Livre)";
      } else if(product.salesOptions?.length){
        priceText = product.salesOptions.map(option => `${escapePrintHtml(option.label || option.detail || option.unit)}: ${option.price == null ? "Consulte" : money(option.price)}`).join("<br>");
        unitText = "opções";
      }
      return `<tr><td>${escapePrintHtml(product.name)}</td><td>${escapePrintHtml(product.description || "—")}</td><td>${priceText}</td><td>${escapePrintHtml(unitText)}</td></tr>`;
    }).join("");
    return `<section><h2>${escapePrintHtml(category)} <small>(${items.length} produtos)</small></h2><table><thead><tr><th>Produto</th><th>Descrição</th><th>Preço</th><th>Unidade / modalidade</th></tr></thead><tbody>${productRows}</tbody></table></section>`;
  }).join("");
  const total = products.length;
  printWindow.document.open();
  printWindow.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Catálogo de Produtos — CompraÊ</title><style>
    *{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#182b3d;margin:24px}header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0875bb;padding-bottom:12px;margin-bottom:20px}h1{font-size:22px;color:#0754a6;margin:0 0 5px}header p{margin:0;color:#65788b}header .date{text-align:right;font-size:11px;color:#65788b}h2{font-size:16px;color:#0754a6;margin:22px 0 8px}h2 small{font-size:11px;color:#718397;font-weight:normal}table{width:100%;border-collapse:collapse;margin-bottom:16px}th,td{border:1px solid #d8e1e9;padding:7px 8px;text-align:left;vertical-align:top}th{background:#edf5fb;color:#17466e;font-size:11px}td{font-size:11px}tr{break-inside:avoid}footer{border-top:1px solid #d8e1e9;margin-top:24px;padding-top:8px;color:#718397;font-size:10px}@page{size:A4;margin:14mm}@media print{body{margin:0}}
    </style></head><body><header><div><h1>CompraÊ — Catálogo de Produtos</h1><p>Lista de todos os produtos cadastrados na vitrine</p></div><div class="date">Emitido em ${new Date().toLocaleString("pt-BR")}<br>${total} produtos cadastrados</div></header>${rows}<footer>CompraÊ — Você escolhe. Nós compramos. Você recebe!</footer><script>window.onload=()=>window.print();<\/script></body></html>`);
  printWindow.document.close();
}

document.getElementById("menuToggle").addEventListener("click",()=>{const nav=document.getElementById("mainNav");const open=nav.classList.toggle("open");document.getElementById("menuToggle").setAttribute("aria-expanded",String(open))});
document.querySelectorAll(".main-nav a").forEach(a=>a.addEventListener("click",()=>document.getElementById("mainNav").classList.remove("open")));
document.getElementById("year").textContent=new Date().getFullYear();
document.getElementById("whatsappHelp").href=WHATSAPP_NUMBER?`https://wa.me/${WHATSAPP_NUMBER}`:"#";
renderProducts();renderCart();

document.getElementById("printCatalogButton")?.addEventListener("click", printFullCatalog);
