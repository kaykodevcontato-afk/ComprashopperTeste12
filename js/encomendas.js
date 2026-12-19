/* CompraÊ DropAtacado — vitrine de produtos selecionados para encomenda.
   A solicitação é enviada por e-mail para orçamento; não realiza compra nem cobrança automática. */
(() => {
  const RECEIVER = 'comprae.shopper@gmail.com';
  const catalogNode = document.getElementById('encomenda-products');
  const grid = document.getElementById('encomendaGrid');
  const empty = document.getElementById('encomendasEmpty');
  const modal = document.getElementById('encomendaModal');
  const form = document.getElementById('encomendaForm');
  if (!catalogNode || !grid || !empty || !modal || !form) return;

  let items = [];
  let selected = null;
  const money = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));

  try {
    const parsed = JSON.parse(catalogNode.textContent || '[]');
    items = Array.isArray(parsed) ? parsed.filter(item => item && item.name && item.price != null) : [];
  } catch (error) {
    console.error('Confira o JSON de produtos do CompraÊ Encomendas.', error);
  }

  function render() {
    empty.hidden = items.length > 0;
    grid.innerHTML = items.map((item, index) => {
      const image = item.image ? `<img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" loading="lazy">` : '<span aria-hidden="true">📦</span>';
      return `<article class="encomenda-card">
        <div class="encomenda-card-image">${image}</div>
        <div class="encomenda-card-body">
          <span class="encomenda-drop-tag">DROPATACADO</span>
          <h4>${escapeHTML(item.name)}</h4>
          <p>${escapeHTML(item.description || 'Produto disponível sob consulta.')}</p>
          <div class="encomenda-price">Preço de atacado sob consulta</div>
          <div class="encomenda-deadline">Previsão: ${escapeHTML(item.deliveryEstimate || 'a confirmar no orçamento')}</div>
          <button class="button button-primary" type="button" data-encomenda-index="${index}">Solicitar pedido no atacado</button>
        </div>
      </article>`;
    }).join('');
  }

  function openRequest(item) {
    selected = item;
    document.getElementById('encomendaSelected').innerHTML = `<strong>${escapeHTML(item.name)}</strong><small>Preço e condições: sob consulta · Prazo estimado: ${escapeHTML(item.deliveryEstimate || 'a confirmar')}</small>`;
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function closeRequest() {
    modal.classList.remove('show');
    document.body.style.overflow = '';
  }

  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-encomenda-index]');
    if (button) openRequest(items[Number(button.dataset.encomendaIndex)]);
  });
  document.getElementById('closeEncomenda').addEventListener('click', closeRequest);
  modal.addEventListener('click', event => { if (event.target === modal) closeRequest(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && modal.classList.contains('show')) closeRequest(); });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!selected) return;
    const data = new FormData(form);
    const subject = `Solicitação CompraÊ DropAtacado - ${selected.name}`;
    const body = [
      'SOLICITAÇÃO DE ENCOMENDA — COMPRAÊ DROPATACADO', '',
      `Produto: ${selected.name}`,
      `Fornecedor/loja de origem (uso interno): ${selected.store || 'Não informado'}`,
      `Preço anunciado no CompraÊ: ${money(selected.price)}`,
      `Prazo estimado anunciado: ${selected.deliveryEstimate || 'A confirmar'}`,
      `Link do produto: ${selected.sourceUrl || 'Não informado'}`,
      `Quantidade: ${data.get('quantidade')}`,
      '', 'DADOS DO CLIENTE',
      `Nome: ${data.get('nome')}`,
      `WhatsApp: ${data.get('telefone')}`,
      `CEP: ${data.get('cep')}`,
      `Endereço de entrega: ${data.get('endereco')}`,
      `Observações: ${data.get('observacoes') || 'Nenhuma'}`,
      '', 'Solicito cotação para compra no atacado, com confirmação de preço, disponibilidade, quantidade mínima e condições de entrega.',
      'Esta mensagem é uma solicitação de pedido no atacado e cotação, não uma confirmação de compra.'
    ].join('\n');
    const href = `mailto:${RECEIVER}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    closeRequest();
    form.reset();
  });

  render();
})();
