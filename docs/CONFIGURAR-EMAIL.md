# CompraÊ — recebimento de pedidos e impressão térmica

Os pedidos por e-mail são enviados para **comprae.shopper@gmail.com**.

## O que chega no e-mail

A integração envia o resumo do pedido e dois arquivos PDF anexados:
- `Pedido_CE-XXXXXXXX_A4.pdf`: versão para conferência/arquivo.
- `Pedido_CE-XXXXXXXX_58mm.pdf`: cupom dimensionado para bobina térmica de 58 mm.

O PDF de 58 mm usa largura de página de 58 mm (164,4 pontos), margens laterais e quebra automática de linhas. Produtos sem preço cadastrado aparecem como **PREÇO A CONFIRMAR**.

## Configuração necessária para envio automático

A pasta `functions/api/order-email.js` é uma Cloudflare Pages Function. Ela **não é executada pelo GitHub Pages**. Para o envio automático com PDFs anexos, publique o projeto no Cloudflare Pages e configure:

1. Crie uma conta no Resend e valide um domínio/remetente autorizado.
2. No painel do Cloudflare Pages, abra o projeto e vá em **Settings → Variables and Secrets**.
3. Cadastre `RESEND_API_KEY` com a chave secreta do Resend.
4. Cadastre `EMAIL_FROM` com o remetente validado no Resend, por exemplo `CompraÊ <pedidos@seudominio.com>`.
5. Cadastre `ALLOWED_ORIGIN` com o domínio do site (ex.: `https://seudominio.com`). Sem ele, a função só aceita pedidos vindos do próprio domínio onde está hospedada.
6. Faça novo deploy incluindo a pasta `functions`.
7. Teste um pedido real e confirme o recebimento dos dois PDFs.

ATENÇÃO: hoje o site NÃO chama a rota `/api/order-email` — o pedido é enviado pelo aplicativo de e-mail do cliente (mailto) ou copiado para o Instagram. A função está pronta e testada, mas para o envio automático funcionar é preciso ligar o checkout do `js/app.js` nela. No GitHub Pages puro, essa rota não existe; nesse caso o envio automático com anexos não funcionará. É necessário hospedar a aplicação no Cloudflare Pages (ou configurar um backend equivalente).

## Impressão em impressora térmica 58 mm

1. Abra o anexo `Pedido_CE-XXXXXXXX_58mm.pdf` recebido no e-mail.
2. Na janela de impressão, selecione a impressora térmica.
3. Selecione papel/rolo de **58 mm** ou tamanho personalizado com largura de 58 mm.
4. Use escala **100% / tamanho real** e margens mínimas ou nenhuma margem, conforme o driver.
5. Desative cabeçalhos e rodapés do navegador/leitor de PDF, se aparecerem.
6. Faça primeiro um teste para ajustar a densidade e o avanço do papel no driver da impressora.

A impressão final também depende da configuração e do driver da impressora instalada no computador.

## Instagram

O site não consegue enviar mensagens automaticamente pelo Instagram. O cliente copia o pedido, abre o perfil `@comprae.arcoverde`, cola a mensagem na conversa e toca em enviar.
