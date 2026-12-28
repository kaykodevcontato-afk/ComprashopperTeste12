# CompraÊ — entrega por distância (v1.6.2)

Publicação escolhida: código no GitHub, deploy pelo Cloudflare Worker `comprashopperteste12`. Passo a passo em `docs/DEPLOY-GITHUB-CLOUDFLARE.md`.

A entrega do **CompraÊ Produtos** é calculada pela distância total da rota:

**base CompraÊ → loja de coleta → cliente**

Base cadastrada:

- Rua Artur Lício, 97, Centro, Arcoverde-PE
- CEP 56506-600
- Coordenadas: -8.42109, -37.05839

## Faixas cobradas do cliente

- Até 3 km: **R$ 5,00**
- De 3,1 a 5 km: **R$ 7,00**
- De 5,1 a 8 km: **R$ 10,00**
- Acima de 8 km: **R$ 10,00 + R$ 1,50 por km adicional**

O valor da entrega é o repasse do entregador. Plano da loja e porcentagem do CompraÊ não entram nessa taxa.

## Como o site calcula

1. O cliente informa endereço, número, bairro e CEP no checkout.
2. O site envia o endereço e os pontos de coleta para `/api/delivery-quote`.
3. A Cloudflare Pages Function consulta a Google Maps Routes API com a base como origem, a(s) loja(s) como parada(s) intermediária(s) e o cliente como destino.
4. A função soma os trechos, aplica a faixa e devolve distância, tempo estimado e taxa.
5. Se o endereço não for localizado, o site pede para conferir os dados. Se a API ainda não estiver configurada ou estiver indisponível, o pedido pode ser enviado com entrega “a confirmar”, para a equipe fechar o valor antes do pagamento.

DropAtacado, Achou! e GEEK não usam esse cálculo local: continuam produto + frete/condições próprias.

## Loja de coleta no cadastro do produto

Produto de loja parceira pode ter estes campos no `index.html`:

```json
"pickupName": "Mercado Parceiro",
"pickupAddress": "Rua Exemplo, 123, Centro, Arcoverde-PE",
"pickupLat": -8.42109,
"pickupLng": -37.05839
```

- `pickupAddress` já funciona; latitude/longitude deixam o ponto mais preciso.
- Sem esses campos, a coleta é considerada na base CompraÊ.
- Se o carrinho tiver produtos de lojas diferentes, o site inclui cada loja uma vez, na ordem em que aparece no carrinho.
- Use somente endereço público da loja parceira. Link e loja de fornecedor de dropshipping continuam fora do site, na planilha privada.

O `painel-cadastro.html` já gera esses campos quando preenchidos. Não publique o painel junto com o site.

## Configuração no Google e no Cloudflare

A rota `/api/delivery-quote` é uma Cloudflare Pages Function. Ela não roda no GitHub Pages puro.

1. No Google Cloud, crie/abra o projeto do CompraÊ e ative a **Routes API**.
2. Ative o faturamento do Google Maps Platform e crie uma chave de API.
3. Restrinja a chave somente à **Routes API**. Como a chamada sai do servidor, não coloque a chave no `index.html`, no `js/app.js` nem em arquivo público.
4. Publique o projeto no Cloudflare Pages incluindo a pasta `functions`.
5. Em **Settings → Variables and Secrets**, cadastre:
   - `GOOGLE_MAPS_API_KEY`: chave secreta do Google Maps.
   - `ALLOWED_ORIGIN`: domínio público do site, por exemplo `https://seudominio.com`. Sem ele, a função só aceita pedidos vindos do próprio domínio onde está hospedada.
6. Faça novo deploy e teste um endereço real de Arcoverde no checkout.
7. No Google Cloud, configure alerta de orçamento e limite de cota diário para evitar gasto inesperado.

A consulta usa rota de carro sem trânsito em tempo real (`TRAFFIC_UNAWARE`) para ficar na faixa básica da API. A distância é a da rota viária, não linha reta.

## Conferência antes de confirmar o pedido

O cálculo depende do endereço digitado e do ponto de coleta cadastrado. Antes de liberar o pagamento, confira endereço, loja de coleta, distância e taxa no pedido recebido. Se o cliente corrigir o endereço depois, recalcule a entrega.
