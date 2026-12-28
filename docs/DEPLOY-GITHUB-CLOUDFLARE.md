# CompraÊ — GitHub + Cloudflare Pages (v1.6.1)

O projeto continua no **GitHub**. O **Cloudflare Pages** só publica o site a partir do repositório e roda as funções em `functions/api/`, onde a chave do Google fica escondida.

## Estrutura esperada no repositório

Na raiz do projeto publicado precisam estar:

```text
index.html
parceiros.html
assets/
css/
js/
functions/api/delivery-quote.js
functions/api/order-email.js
scripts/build-cloudflare.mjs
package.json
wrangler.toml
_routes.json
_headers
```

Se esses arquivos estiverem dentro de uma subpasta do repositório, informe essa subpasta em **Root directory** no Cloudflare.

O `painel-cadastro.html` pode continuar no repositório para uso interno, mas o build **não copia o painel para `dist/`**, então ele não fica público no site. A planilha de fornecedores não deve ser commitada.

## 1. Subir a v1.6.1 no GitHub

Envie/atualize no repositório os arquivos da v1.6.1, principalmente:

- `index.html`, `css/style.css`, `js/app.js`
- `functions/api/delivery-quote.js`
- `scripts/build-cloudflare.mjs`
- `package.json`, `wrangler.toml`, `_routes.json`, `_headers`, `.gitignore`
- `docs/CONFIGURAR-ENTREGA.md` e este arquivo

Não envie chave do Google, arquivo `.env` nem planilha de fornecedores.

## 2. Criar o projeto no Cloudflare Pages

1. Entre no Cloudflare e abra **Workers & Pages**.
2. Clique em **Create application → Pages → Connect to Git** (ou **Import an existing Git repository**).
3. Escolha **GitHub**, autorize o acesso e selecione o repositório do CompraÊ.
4. Use estas configurações:

| Campo | Valor |
| --- | --- |
| Project name | `comprae-arcoverde` |
| Production branch | `main` (ou a branch principal do repositório) |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | vazio, ou a subpasta onde está o `index.html` |

O build copia só os arquivos públicos para `dist/`. A pasta `functions/` fica na raiz do projeto, fora de `dist/`, como o Cloudflare Pages espera.

## 3. Cadastrar os segredos no Cloudflare

No projeto Pages, abra **Settings → Variables and Secrets** e cadastre em **Production** (e em Preview, se for testar por link de prévia):

| Nome | Valor |
| --- | --- |
| `GOOGLE_MAPS_API_KEY` | chave secreta da Google Maps Routes API |
| `ALLOWED_ORIGIN` | domínio público do site, ex.: `https://comprae-arcoverde.pages.dev` |

Se depois ligar o e-mail automático de pedidos, cadastre também `RESEND_API_KEY` e `EMAIL_FROM`. Sem isso, o pedido continua por e-mail do cliente/Instagram, como hoje.

Depois de cadastrar ou trocar segredo, faça um novo deploy para valer.

## 4. Criar a chave no Google

1. No Google Cloud, ative a **Routes API** e o faturamento do Google Maps Platform.
2. Crie uma chave de API.
3. Restrinja a chave somente à **Routes API**.
4. Configure alerta de orçamento e limite de cota diário.
5. Cole a chave somente no Cloudflare, em `GOOGLE_MAPS_API_KEY`. Nunca cole no GitHub, no `index.html` ou no `js/app.js`.

## 5. Testar depois do deploy

1. Abra o endereço `*.pages.dev` gerado pelo Cloudflare.
2. Confira se `index.html` e `parceiros.html` abrem.
3. Tente abrir `/painel-cadastro.html`: ele **não** deve aparecer no site publicado.
4. Adicione um produto do CompraÊ Produtos ao carrinho.
5. No checkout, informe um endereço real de Arcoverde e clique em **Calcular entrega**.
6. Confira se aparece taxa e distância. Exemplo esperado: rota total de 3,4 km = **R$ 7,00**.
7. Se aparecer “entrega a confirmar”, confira se o deploy incluiu `functions/`, se `GOOGLE_MAPS_API_KEY` está cadastrada e se houve novo deploy depois de cadastrar o segredo.

## 6. Domínio próprio

Quando tiver domínio, adicione em **Custom domains** no projeto Pages e atualize `ALLOWED_ORIGIN` para esse domínio, por exemplo `https://comprae.com.br`. Faça novo deploy depois da troca.

## Atualizações futuras

Cada push na branch de produção do GitHub gera novo deploy automático no Cloudflare. Continue versionando os zips entregues, por exemplo `Comprashopper-melhorado-v1.6.1.zip`, mas a fonte oficial do projeto passa a ser o repositório.
