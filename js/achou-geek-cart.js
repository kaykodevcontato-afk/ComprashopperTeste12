/* Carrinho conjunto CompraÊ Achou! + CompraÊ GEEK, separado dos outros carrinhos. */
(() => {
  'use strict';
  const STORAGE_KEY = 'comprae-achou-geek-cart-v1';
  const RECEIVER = 'comprae.shopper@gmail.com';
  const $ = id => document.getElementById(id);
  const money = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const readCatalog = (id, section) => {
    try {
      const parsed = JSON.parse($(id)?.textContent || '[]');
      return Array.isArray(parsed) ? parsed.filter(p=>p&&p.example!==true).map(product => ({ ...product, section })) : [];
    } catch (error) { console.error(`Erro ao ler catálogo ${section}.`, error); return []; }
  };
  const products = [
    ...readCatalog('comprae-aprovou-products', 'CompraÊ Achou!'),
    ...readCatalog('comprae-geek-products', 'CompraÊ GEEK')
  ];
  const keyOf = product => `${product.section}::${product.id}`;
  const findProduct = key => products.find(product => keyOf(product) === key);
  let cart = [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) cart = saved.filter(row => findProduct(row.key) && Number(row.qty) > 0);
  } catch (_) { cart = []; }

  const drawer = $('achouGeekCartDrawer');
  const overlay = $('achouGeekCartOverlay');
  const list = $('achouGeekCartItems');
  const checkoutModal = $('agCheckoutModal');
  const sendModal = $('agSendModal');
  let customer = null;
  let orderNumber = '';

  function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch (error) { console.warn('Não foi possível salvar o carrinho.', error); } }
  function subtotal() {
    return cart.reduce((sum, row) => {
      const product = findProduct(row.key);
      const price = product && product.price !== null && product.price !== '' ? Number(product.price) : NaN;
      return sum + (Number.isFinite(price) ? price * row.qty : 0);
    }, 0);
  }
  function commission(value) { return value >= 100 ? 10 : value >= 50 ? 8 : value >= 25 ? 5 : value > 0 ? 2.5 : 0; }
  function totals() { const sub = subtotal(), fee = commission(sub), delivery = cart.length ? 5 : 0; return { sub, fee, delivery, total: sub + fee + delivery }; }

  function render() {
    const count = cart.reduce((sum, row) => sum + row.qty, 0);
    document.querySelectorAll('[data-achou-geek-count]').forEach(node => { node.textContent = String(count); });
    const t = totals();
    $('agSubtotal').textContent = money(t.sub); $('agCommission').textContent = money(t.fee);
    $('agDelivery').textContent = money(t.delivery); $('agTotal').textContent = money(t.total);
    $('agCheckoutSubtotal').textContent = money(t.sub); $('agCheckoutCommission').textContent = money(t.fee);
    $('agCheckoutDelivery').textContent = money(t.delivery); $('agCheckoutTotal').textContent = money(t.total);
    $('agCheckoutButton').disabled = count === 0;
    if (!cart.length) {
      list.innerHTML = '<div class="empty-cart"><span>🛒</span><strong>Seu carrinho está vazio</strong><p>Adicione produtos do CompraÊ Achou! ou GEEK.</p></div>';
      return;
    }
    list.innerHTML = cart.map(row => {
      const product = findProduct(row.key); if (!product) return '';
      const price = product.price !== null && product.price !== '' ? Number(product.price) : NaN;
      const hasPrice = Number.isFinite(price);
      return `<div class="cart-line"><div class="cart-line-icon">🛍️</div><div><strong>${escapeHTML(product.name)}</strong><small>${escapeHTML(product.section)} · ${hasPrice ? `${money(price)} / unidade` : 'Preço a confirmar'}</small><div class="qty-controls"><button type="button" data-ag-qty="${escapeHTML(row.key)}" data-delta="-1" aria-label="Diminuir quantidade">−</button><b>${row.qty}</b><button type="button" data-ag-qty="${escapeHTML(row.key)}" data-delta="1" aria-label="Aumentar quantidade">+</button></div></div><strong class="cart-line-total">${hasPrice ? money(price * row.qty) : 'A confirmar'}</strong></div>`;
    }).join('');
  }
  function openCart() { drawer.classList.add('open'); overlay.classList.add('show'); drawer.setAttribute('aria-hidden', 'false'); }
  function closeCart() { drawer.classList.remove('open'); overlay.classList.remove('show'); drawer.setAttribute('aria-hidden', 'true'); }
  document.querySelectorAll('[data-open-achou-geek-cart]').forEach(button => button.addEventListener('click', openCart));
  $('closeAchouGeekCart').addEventListener('click', closeCart);
  overlay.addEventListener('click', closeCart);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeCart(); checkoutModal.classList.remove('show'); sendModal.classList.remove('show'); } });

  ['aprovouGrid', 'geekProductGrid'].forEach(gridId => {
    const grid = $(gridId);
    if (!grid) return;
    grid.addEventListener('click', event => {
      const button = event.target.closest('[data-add-catalog]'); if (!button) return;
      const section = gridId === 'aprovouGrid' ? 'CompraÊ Achou!' : 'CompraÊ GEEK';
      const key = `${section}::${button.dataset.addCatalog}`;
      if (!findProduct(key)) { console.error('Produto não encontrado no catálogo do carrinho:', key); return; }
      const existing = cart.find(row => row.key === key);
      if (existing) existing.qty = Math.min(999, existing.qty + 1); else cart.push({ key, qty: 1 });
      persist(); render();
      const original = button.textContent; button.textContent = '✓ Adicionado'; button.disabled = true;
      setTimeout(() => { button.textContent = original; button.disabled = false; }, 850);
    });
  });
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-ag-qty]'); if (!button) return;
    const row = cart.find(item => item.key === button.dataset.agQty); if (!row) return;
    row.qty = Math.min(999, row.qty + Number(button.dataset.delta));
    if (row.qty <= 0) cart = cart.filter(item => item !== row);
    persist(); render();
  });

  $('agCheckoutButton').addEventListener('click', () => { closeCart(); checkoutModal.classList.add('show'); });
  $('closeAgCheckout').addEventListener('click', () => checkoutModal.classList.remove('show'));
  $('agCheckoutForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!cart.length || !event.currentTarget.reportValidity()) return;
    customer = Object.fromEntries(new FormData(event.currentTarget).entries());
    const phoneDigits=String(customer.telefone||'').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
    const cepDigits=String(customer.cep||'').replace(/\D/g,'');
    if(phoneDigits.length<10||phoneDigits.length>11){alert('Confira o telefone: informe DDD + número (10 ou 11 dígitos).');return;}
    if(cepDigits.length!==8){alert('Confira o CEP: ele deve ter 8 dígitos.');return;}
    customer.cep=cepDigits.replace(/^(\d{5})(\d{3})$/,'$1-$2');
    let next = 1;
    try{ next = (Number(localStorage.getItem('compraeAgLastOrder')) || 0) + 1; localStorage.setItem('compraeAgLastOrder', String(next)); }catch(_){}
    orderNumber = String(next).padStart(6, '0');
    checkoutModal.classList.remove('show'); sendModal.classList.add('show');
  });
  function buildOrderMessage() {
    const t = totals();
    const itemLines = cart.map((row, index) => {
      const product = findProduct(row.key);
      const price = product.price !== null && product.price !== '' ? Number(product.price) : NaN;
      const known = Number.isFinite(price);
      return `${index + 1}. ${product.name}\n   Sessão: ${product.section}\n   Quantidade: ${row.qty}\n   Preço unitário: ${known ? money(price) : 'A confirmar'}\n   Total: ${known ? money(price * row.qty) : 'A confirmar'}${product.productUrl ? `\n   Link do produto: ${product.productUrl}` : ''}`;
    }).join('\n\n');
    return [
      'COMPRAÊ — PEDIDO ACHOU! + GEEK', `PEDIDO Nº ${orderNumber}`, `Data: ${new Date().toLocaleString('pt-BR')}`, '',
      'DADOS DO CLIENTE', `Nome: ${customer.nome}`, `Telefone: ${customer.telefone}`, `WhatsApp: ${customer.temWhatsapp}`,
      `E-mail: ${customer.email}`, `Instagram: ${customer.instagram || 'Não informado'}`,
      `Endereço: ${customer.endereco}, Nº ${customer.numero}`, `Bairro: ${customer.bairro}`, `CEP: ${customer.cep}`,
      `Referência: ${customer.referencia || 'Não informada'}`, '', 'PRODUTOS', itemLines, '', 'RESUMO DO PEDIDO',
      `Produtos: ${money(t.sub)}`, `Comissão CompraÊ: ${money(t.fee)}`, `Entrega: ${money(t.delivery)}`,
      `TOTAL: ${money(t.total)}`, `Pagamento: ${customer.pagamento}`, `Observações: ${customer.observacoes || 'Nenhuma'}`,
      '', 'Aguardar confirmação da equipe CompraÊ e instruções de pagamento.'
    ].join('\n');
  }
  $('closeAgSend').addEventListener('click', () => sendModal.classList.remove('show'));
  $('agSendEmail').addEventListener('click', () => {
    const body = buildOrderMessage();
    const subject = `Pedido CompraÊ Achou! + GEEK - ${customer.nome}`;
    location.href = `mailto:${RECEIVER}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    $('agClearAfterSend').hidden = false;
    $('agSendFeedback').textContent = 'Confira o pedido no aplicativo de e-mail e toque em Enviar.';
  });
  $('agSendInstagram').addEventListener('click', async () => {
    const message = buildOrderMessage();
    try { await navigator.clipboard.writeText(message); }
    catch (_) { const textarea = document.createElement('textarea'); textarea.value = message; document.body.appendChild(textarea); textarea.select(); document.execCommand('copy'); textarea.remove(); }
    $('agClearAfterSend').hidden = false;
    $('agSendFeedback').textContent = 'Pedido copiado. Cole a mensagem no Instagram e envie.';
    window.open('https://www.instagram.com/comprae.arcoverde/?hl=pt-br', '_blank', 'noopener,noreferrer');
  });
  $('agClearAfterSend').addEventListener('click', () => {
    cart = []; persist(); render(); sendModal.classList.remove('show'); $('agCheckoutForm').reset(); customer = null; orderNumber = '';
  });
  render();
})();
