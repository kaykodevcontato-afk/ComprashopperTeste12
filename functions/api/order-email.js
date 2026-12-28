/**
 * Cloudflare Worker - envia o pedido por e-mail com dois PDFs anexos:
 * 1) Pedido A4 para arquivo/conferência.
 * 2) Cupom 58 mm para impressora térmica.
 */
const DESTINATION = "comprae.shopper@gmail.com";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function ascii(value="") {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^\x20-\x7E]/g,"?").replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
}
function wrap(value, max) {
  const words=String(value).split(/\s+/); const lines=[]; let line="";
  for(const word of words){ if((line+" "+word).trim().length>max && line){lines.push(line);line=word;} else line=(line+" "+word).trim(); }
  if(line) lines.push(line); return lines;
}
function makePdf(lines, pageWidth, pageHeight, fontSize, margin, lineGap) {
  // Quebra em várias páginas quando as linhas não cabem (antes o excedente sumia).
  const perPage=Math.max(1,Math.floor((pageHeight-margin*2)/lineGap));
  const pages=[];
  for(let i=0;i<lines.length;i+=perPage) pages.push(lines.slice(i,i+perPage));
  if(!pages.length) pages.push([]);
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_,i)=>`${3+i*2} 0 R`).join(" ")}] /Count ${pages.length} >>`
  ];
  const fontId=3+pages.length*2;
  pages.forEach((pageLines,i)=>{
    let content="BT\n/F1 "+fontSize+" Tf\n";
    let y=pageHeight-margin;
    for(const line of pageLines){
      content+="1 0 0 1 "+margin+" "+y+" Tm ("+ascii(line)+") Tj\n";
      y-=lineGap;
    }
    content+="ET";
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4+i*2} 0 R >>`);
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  let pdf="%PDF-1.4\n%COMPRAE\n"; const offsets=[0];
  objects.forEach((obj,i)=>{offsets.push(pdf.length);pdf+=(i+1)+" 0 obj\n"+obj+"\nendobj\n";});
  const xref=pdf.length; pdf+="xref\n0 "+(objects.length+1)+"\n0000000000 65535 f \n";
  for(let i=1;i<offsets.length;i++) pdf+=String(offsets[i]).padStart(10,"0")+" 00000 n \n";
  pdf+="trailer\n<< /Size "+(objects.length+1)+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF";
  return new TextEncoder().encode(pdf);
}
function toBase64(bytes) {
  let binary=""; const chunk=0x8000;
  for(let i=0;i<bytes.length;i+=chunk) binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));
  return btoa(binary);
}
function buildOrderPdfs(order, orderId, items, subtotal, totals = {}) {
  const commission = Number(totals.commission) || 0;
  const delivery = totals.delivery == null ? null : Number(totals.delivery);
  const totalKm = totals.totalKm == null ? null : Number(totals.totalKm);
  const legs = Array.isArray(totals.legs) ? totals.legs : [];
  const grandTotal = Number.isFinite(Number(totals.total)) ? Number(totals.total) : subtotal + commission + (delivery || 0);
  const money=n=>Number(n).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const customer=[
    "COMPRAE - PEDIDO DO CLIENTE", "Pedido: "+orderId,
    "Data: "+new Date().toLocaleString("pt-BR"), "",
    "DADOS DO CLIENTE",
    "Nome: "+order.nome, "WhatsApp: "+order.telefone,
    "E-mail: "+(order.email||"Nao informado"),
    "Endereco: "+order.endereco+", "+order.numero,
    "Bairro: "+order.bairro,
    "Referencia: "+(order.referencia||"Nao informada"), "",
    "ITENS DO PEDIDO"
  ];
  for(const item of items){
    customer.push(...wrap(item.name,68));
    if(item.detail) customer.push(...wrap(`${item.detail}${item.unit ? " / "+item.unit : ""}`,68));
    customer.push(item.price == null ? `${item.qty} x - PRECO A CONFIRMAR` : `${item.qty} x ${money(item.price)} = ${money(item.qty*item.price)}`);
  }
  customer.push("", "Subtotal dos produtos: "+money(subtotal),
    "Comissao CompraE: "+money(commission),
    "Entrega: "+(delivery == null ? "A confirmar" : money(delivery)));
  if(totalKm != null && Number.isFinite(totalKm)) customer.push("Distancia da entrega: "+totalKm.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" km");
  for(const leg of legs) customer.push(...wrap(`Rota: ${leg.from} -> ${leg.to}: ${Number(leg.km).toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})} km`,68));
  customer.push((delivery == null ? "TOTAL PARCIAL (sem entrega): " : "TOTAL: ")+money(grandTotal),
    "Pagamento: "+order.pagamento,
    "Agendamento: "+(order.agendamento||order.data_agendamento||"A combinar"),
    "Observacoes: "+(order.observacoes||"Nenhuma"), "",
    "Pedido recebido pela plataforma CompraE.",
    "Aguardar confirmacao do estabelecimento.");
  const a4=makePdf(customer,595,842,9,42,14);

  const receipt=[
    "       COMPRAE",
    "      PEDIDO",
    "------------------------------",
    "N.: "+orderId,
    "Cliente: "+order.nome,
    "WhatsApp: "+order.telefone,
    ...wrap("Endereco: "+order.endereco+", "+order.numero+" - "+order.bairro,34),
    ...wrap("Referencia: "+(order.referencia||"Nao informada"),34),
    "--------------------------------",
    "PRODUTOS"
  ];
  for(const item of items){
    receipt.push(...wrap(item.name,34));
    if(item.detail || item.unit) receipt.push(...wrap([item.detail,item.unit].filter(Boolean).join(" / "),34));
    receipt.push(item.price == null ? `${item.qty} x PRECO A CONFIRMAR` : `${item.qty} x ${money(item.price)}`);
    receipt.push(item.price == null ? "Total: A CONFIRMAR" : "Total: "+money(item.qty*item.price));
    receipt.push("");
  }
  receipt.push("--------------------------------","Subtotal: "+money(subtotal),
    "Comissao: "+money(commission),
    "Entrega: "+(delivery == null ? "A confirmar" : money(delivery)));
  if(totalKm != null && Number.isFinite(totalKm)) receipt.push("Distancia: "+totalKm.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})+" km");
  receipt.push((delivery == null ? "TOTAL PARCIAL: " : "TOTAL: ")+money(grandTotal),
    "Pagamento: "+order.pagamento,
    ...wrap("Obs.: "+(order.observacoes||"Nenhuma"),34),
    "--------------------------------","COMPRAE - VIA DA LOJA");
  const height=Math.max(340,receipt.length*12+65);
  // Largura física de 58 mm (164,4 pt), com margens laterais de 8 pt.
  const thermal=makePdf(receipt,164.4,height,8,8,12);
  return [
    {filename:`Pedido_${orderId}_A4.pdf`,content:toBase64(a4),content_type:"application/pdf"},
    {filename:`Pedido_${orderId}_58mm.pdf`,content:toBase64(thermal),content_type:"application/pdf"}
  ];
}

async function handleOrderEmail(request, env) {
    // CORS: só o domínio do site (ALLOWED_ORIGIN) ou a própria origem.
    const reqOrigin=request.headers.get("Origin")||"";
    const allowed=env.ALLOWED_ORIGIN||"";
    let corsOrigin="";
    if(allowed){ if(reqOrigin===allowed) corsOrigin=allowed; }
    else if(reqOrigin){ try{ if(new URL(reqOrigin).host===new URL(request.url).host) corsOrigin=reqOrigin; }catch(_){} }
    if(reqOrigin && !corsOrigin) return json({error:"Origem nao permitida."},403);
    if(request.method==="OPTIONS") return new Response(null,{status:204,headers:{
      ...(corsOrigin?{"Access-Control-Allow-Origin":corsOrigin}:{}),"Access-Control-Allow-Methods":"POST, OPTIONS",
      "Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"}});
    if(request.method!=="POST") return json({error:"Metodo nao permitido."},405);
    if(!env.RESEND_API_KEY||!env.EMAIL_FROM) return json({error:"Servico de e-mail ainda nao configurado."},503);
    let order; try{order=await request.json();}catch{return json({error:"Dados do pedido invalidos."},400);}
    const required=["nome","telefone","endereco","numero","bairro","pagamento"];
    if(required.some(k=>!String(order[k]||"").trim())) return json({error:"Preencha os campos obrigatorios."},400);
    // Limites de tamanho e formatos básicos (evita abuso/spam gigante).
    const limits={nome:80,telefone:20,email:120,endereco:120,numero:12,bairro:60,referencia:120,observacoes:500,pagamento:40,cep:9,instagram:40};
    for(const [k,max] of Object.entries(limits)) if(order[k]!=null) order[k]=String(order[k]).slice(0,max);
    if(order.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)) return json({error:"E-mail invalido."},400);
    const phoneDigits=String(order.telefone).replace(/\D/g,"").replace(/^55(?=\d{10,11}$)/,"");
    if(phoneDigits.length<10||phoneDigits.length>11) return json({error:"Telefone invalido."},400);
    if(!Array.isArray(order.items)||order.items.length<1||order.items.length>50) return json({error:"Carrinho invalido."},400);
    const items=order.items.map(item=>({
      name:String(item.name||"Produto").slice(0,120),
      detail:String(item.detail||"").slice(0,120),
      unit:String(item.unit||"").slice(0,40),
      qty:Math.max(1,Math.min(999,Number(item.qty)||1)),
      price:item.price===null || item.price===undefined || item.price==="" ? null : Math.max(0,Number(item.price)||0)
    }));
    const subtotal=items.reduce((s,i)=>s+(i.price==null?0:i.qty*i.price),0);
    const commission=Math.max(0,Math.min(1000,Number(order.commission)||0));
    const delivery=order.delivery===null || order.delivery===undefined || order.delivery===""
      ? null : Math.max(0,Math.min(1000,Number(order.delivery)||0));
    const quote=order.deliveryQuote && typeof order.deliveryQuote==="object" ? order.deliveryQuote : {};
    const totalKm=quote.totalKm===null || quote.totalKm===undefined || quote.totalKm===""
      ? null : Math.max(0,Math.min(500,Number(quote.totalKm)||0));
    const legs=(Array.isArray(quote.legs)?quote.legs:[]).slice(0,11).map(leg=>({
      from:String(leg?.from||"Ponto").slice(0,80),
      to:String(leg?.to||"Cliente").slice(0,80),
      km:Math.max(0,Math.min(500,Number(leg?.km)||0))
    }));
    const totals={commission,delivery,totalKm,legs,total:subtotal+commission+(delivery||0)};
    const orderId=`CE-${Date.now().toString().slice(-8)}`;
    const money=n=>Number(n).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
    const rows=items.map(i=>`<tr><td style="padding:9px;border-bottom:1px solid #eee">${escapeHtml(i.name)}${i.detail?`<br><small>${escapeHtml(i.detail)}${i.unit?" / "+escapeHtml(i.unit):""}</small>`:""}</td><td style="padding:9px;text-align:center;border-bottom:1px solid #eee">${i.qty}</td><td style="padding:9px;text-align:right;border-bottom:1px solid #eee">${i.price==null?"A confirmar":money(i.qty*i.price)}</td></tr>`).join("");
    const html=`<!doctype html><html><body style="font-family:Arial,sans-serif;color:#172b4d"><h1>Novo pedido CompraE</h1><h2>${orderId}</h2><h3>Cliente</h3><p><b>Nome:</b> ${escapeHtml(order.nome)}<br><b>WhatsApp:</b> ${escapeHtml(order.telefone)}<br><b>E-mail:</b> ${escapeHtml(order.email||"Nao informado")}<br><b>Endereco:</b> ${escapeHtml(order.endereco)}, ${escapeHtml(order.numero)} - ${escapeHtml(order.bairro)}<br><b>Referencia:</b> ${escapeHtml(order.referencia||"Nao informada")}</p><h3>Produtos</h3><table style="width:100%;border-collapse:collapse"><tr><th align="left">Produto</th><th>Qtd.</th><th align="right">Total</th></tr>${rows}</table><h2>Produtos: ${money(subtotal)}<br>Comissao CompraE: ${money(commission)}<br>Entrega: ${delivery==null?"A confirmar":money(delivery)}${totalKm==null?"":`<br>Distancia: ${totalKm.toLocaleString("pt-BR",{minimumFractionDigits:1,maximumFractionDigits:1})} km`}<br>${delivery==null?"Total parcial (sem entrega)":"Total"}: ${money(totals.total)}</h2><p><b>Pagamento:</b> ${escapeHtml(order.pagamento)}<br><b>Observacoes:</b> ${escapeHtml(order.observacoes||"Nenhuma")}</p><p>Os arquivos PDF A4 e 58 mm estao anexados a este e-mail. O PDF 58 mm foi formatado para bobina termica de 58 mm.</p></body></html>`;
    const attachments=buildOrderPdfs(order,orderId,items,subtotal,totals);
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{
      "Authorization":`Bearer ${env.RESEND_API_KEY}`,"Content-Type":"application/json"},
      body:JSON.stringify({from:env.EMAIL_FROM,to:[DESTINATION],subject:`Pedido ${orderId} — CompraÊ`,html,attachments})});
    if(!response.ok){console.error("Resend recusou o envio:",response.status);return json({error:"Falha ao enviar o e-mail."},502);}
    return json({success:true,orderId,attachments:["A4","58mm"]});
}

// Cloudflare Pages Functions chamam onRequest; o export default mantém
// compatibilidade se o arquivo for usado como Worker.
export async function onRequest(context){ return handleOrderEmail(context.request, context.env); }
export default { fetch: handleOrderEmail };
