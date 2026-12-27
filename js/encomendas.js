/* CompraÊ DropAtacado — carrinho independente para solicitar orçamento. */
(() => {
  const RECEIVER = 'comprae.shopper@gmail.com';
  const STORAGE_KEY = 'comprae_dropatacado_quote_cart_v1';
  const catalogNode = document.getElementById('encomenda-products');
  const grid = document.getElementById('encomendaGrid');
  const empty = document.getElementById('encomendasEmpty');
  const modal = document.getElementById('encomendaModal');
  const form = document.getElementById('encomendaForm');
  const cartList = document.getElementById('quoteCartList');
  const countNode = document.getElementById('quoteCartCount');
  const openCartButton = document.getElementById('openQuoteCart');
  const searchInput = document.getElementById('encomendaSearch');
  let searchTerm = '';
  const matches = item => !searchTerm || [item.name, item.description, item.store, item.category].some(value => String(value || '').toLocaleLowerCase('pt-BR').includes(searchTerm));
  if (!catalogNode || !grid || !empty || !modal || !form || !cartList) return;

  let items = [];
  let quoteCart = [];
  const money = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  try {
    const parsed = JSON.parse(catalogNode.textContent || '[]');
    items = Array.isArray(parsed) ? parsed.filter(item => item && item.name && item.price != null && item.example !== true) : []; // exemplos fora da vitrine
  } catch (error) { console.error('Confira o JSON de produtos do CompraÊ DropAtacado.', error); }
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(saved)) quoteCart = saved.filter(row => items.some(item => String(item.id) === String(row.id)) && Number(row.quantity) > 0);
  } catch (_) { quoteCart = []; }

  function persist() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(quoteCart)); } catch (_) {} }
  function updateCount() { countNode.textContent = String(quoteCart.reduce((sum, row) => sum + Number(row.quantity || 0), 0)); }
  function render() {
    const visibleItems = items.map((item, index) => ({item, index})).filter(({item}) => matches(item));
    empty.hidden = items.length > 0 && visibleItems.length > 0;
    if (items.length && !visibleItems.length) { empty.hidden = false; empty.innerHTML = '<span>🔎</span><strong>Nenhum produto encontrado.</strong><p>Tente outro nome ou termo de busca.</p>'; }
    grid.innerHTML = visibleItems.map(({item, index}) => {
      const image = item.image ? `<img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" loading="lazy">` : '<span aria-hidden="true">📦</span>';
      return `<article class="encomenda-card"><div class="encomenda-card-image">${image}</div><div class="encomenda-card-body">
        <span class="encomenda-drop-tag">DROPATACADO</span><h4>${escapeHTML(item.name)}</h4>
        <p>${escapeHTML(item.description || 'Produto disponível sob consulta.')}</p>
        <div class="encomenda-price">Preço de atacado sob consulta</div>
        <div class="encomenda-deadline">Previsão: ${escapeHTML(item.deliveryEstimate || 'a confirmar no orçamento')}</div>
        <label class="quote-quantity-label">Quantidade desejada<input type="number" min="1" max="9999" value="1" inputmode="numeric" data-quote-quantity="${index}" aria-label="Quantidade de ${escapeHTML(item.name)}"></label>
        <button class="button button-primary" type="button" data-add-quote="${index}">＋ Adicionar à consulta</button>
      </div></article>`;
    }).join('');
    updateCount();
  }
  function renderCart() {
    if (!quoteCart.length) {
      cartList.innerHTML = '<div class="quote-cart-empty"><strong>Sua lista está vazia.</strong><p>Adicione produtos da vitrine para solicitar um orçamento.</p></div>';
      return;
    }
    cartList.innerHTML = quoteCart.map(row => {
      const item = items.find(product => String(product.id) === String(row.id));
      if (!item) return '';
      return `<article class="quote-cart-row"><div class="quote-cart-product"><strong>${escapeHTML(item.name)}</strong><small>Preço e condições sob consulta</small></div>
        <label>Qtd.<input type="number" min="1" max="9999" value="${Number(row.quantity)}" data-cart-quantity="${escapeHTML(row.id)}" aria-label="Quantidade de ${escapeHTML(item.name)}"></label>
        <button type="button" class="quote-remove" data-remove-quote="${escapeHTML(row.id)}" aria-label="Remover ${escapeHTML(item.name)}">Remover</button></article>`;
    }).join('');
  }
  function openCart() {
    document.getElementById('encomendaModalTitle').textContent = 'Minha solicitação de orçamento';
    renderCart(); modal.classList.add('show'); document.body.style.overflow = 'hidden';
  }
  function closeCart() { modal.classList.remove('show'); document.body.style.overflow = ''; }

  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-add-quote]');
    if (!button) return;
    const index = Number(button.dataset.addQuote), item = items[index];
    const input = grid.querySelector(`[data-quote-quantity="${index}"]`);
    const quantity = Math.max(1, Math.min(9999, Number(input?.value) || 1));
    const existing = quoteCart.find(row => String(row.id) === String(item.id));
    if (existing) existing.quantity += quantity; else quoteCart.push({ id: item.id, quantity });
    persist(); updateCount();
    const old = button.textContent; button.textContent = '✓ Adicionado à consulta'; button.disabled = true;
    setTimeout(() => { button.textContent = old; button.disabled = false; }, 1100);
  });
  cartList.addEventListener('change', event => {
    const input = event.target.closest('[data-cart-quantity]'); if (!input) return;
    const row = quoteCart.find(entry => String(entry.id) === String(input.dataset.cartQuantity));
    if (row) row.quantity = Math.max(1, Math.min(9999, Number(input.value) || 1));
    persist(); renderCart(); updateCount();
  });
  cartList.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-quote]'); if (!button) return;
    quoteCart = quoteCart.filter(row => String(row.id) !== String(button.dataset.removeQuote));
    persist(); renderCart(); updateCount();
  });
  searchInput?.addEventListener('input', () => { searchTerm = searchInput.value.trim().toLocaleLowerCase('pt-BR'); render(); });
  openCartButton?.addEventListener('click', openCart);
  document.getElementById('closeEncomenda').addEventListener('click', closeCart);
  modal.addEventListener('click', event => { if (event.target === modal) closeCart(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && modal.classList.contains('show')) closeCart(); });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!quoteCart.length) { alert('Adicione pelo menos um produto à sua solicitação de orçamento.'); return; }
    const data = new FormData(form);
    const phoneDigits=String(data.get('telefone')||'').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'');
    const cepDigits=String(data.get('cep')||'').replace(/\D/g,'');
    if(phoneDigits.length<10||phoneDigits.length>11){alert('Confira o telefone: informe DDD + número (10 ou 11 dígitos).');return;}
    if(cepDigits.length!==8){alert('Confira o CEP: ele deve ter 8 dígitos.');return;}
    const productLines = quoteCart.map((row, index) => {
      const item = items.find(product => String(product.id) === String(row.id));
      return `${index + 1}. ${item.name}\n   Quantidade: ${row.quantity}\n   Prazo estimado: ${item.deliveryEstimate || 'A confirmar'}`;
    });
    const internalLines = quoteCart.map(row => {
      const item = items.find(product => String(product.id) === String(row.id));
      return `${item.name} | Quantidade: ${row.quantity} | Origem: ${item.store || 'Não informada'} | Preço de referência: ${money(item.price)} | Link: ${item.sourceUrl || 'Não informado'}`;
    });
    const subject = `Solicitação de orçamento CompraÊ DropAtacado - ${data.get('nome')} - ${quoteCart.length} produto(s)`;
    const body = [
      'SOLICITAÇÃO DE ORÇAMENTO — COMPRAÊ DROPATACADO', '', 'PRODUTOS SOLICITADOS', ...productLines, '',
      'DADOS DO CLIENTE', `Nome: ${data.get('nome')}`, `Telefone: ${data.get('telefone')}`,
      `WhatsApp: ${data.get('temWhatsapp')}`, `E-mail: ${data.get('email')}`, `Instagram: ${data.get('instagram') || 'Não informado'}`,
      `CEP: ${data.get('cep')}`, `Endereço: ${data.get('endereco')}, Nº ${data.get('numero')}`,
      `Bairro: ${data.get('bairro')}`, `Ponto de referência: ${data.get('referencia') || 'Não informado'}`,
      `Observações: ${data.get('observacoes') || 'Nenhuma'}`,
      '', 'INFORMAÇÕES INTERNAS PARA A EQUIPE COMPRAÊ', ...internalLines, '',
      'Solicito orçamento dos produtos e quantidades acima, incluindo preço, disponibilidade, quantidade mínima e condições de entrega.',
      'Esta mensagem é apenas uma solicitação de orçamento. Não confirma compra nem gera cobrança.'
    ].join('\n');
    // Não apaga a lista aqui: o site não sabe se o cliente tocou em Enviar
    // no app de e-mail. A lista fica guardada e pode ser limpa no botão abaixo.
    window.location.href = `mailto:${RECEIVER}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const clearButton=document.getElementById('clearQuoteCart');
    if(clearButton) clearButton.hidden=false;
    alert('Confira a solicitação no seu aplicativo de e-mail e toque em Enviar. Sua lista continua guardada aqui até você limpar.');
  });
  document.getElementById('clearQuoteCart')?.addEventListener('click', () => {
    quoteCart = []; persist(); renderCart(); render(); form.reset();
    document.getElementById('clearQuoteCart').hidden = true; closeCart();
  });
  render();
})();
