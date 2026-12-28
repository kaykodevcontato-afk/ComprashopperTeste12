# CompraÊ — GitHub + Cloudflare Worker (v1.9.6)

O projeto continua no **GitHub** (`kaykodevcontato-afk/ComprashopperTeste12`). O **Cloudflare Worker** `comprashopperteste12` publica o site a partir do repositório, serve os arquivos estáticos de `dist/` e roda `/api/order-email` com os segredos escondidos no servidor.

## Antes de clicar em Deploy

Suba a **v1.9.6** no GitHub. Na raiz do repositório precisam estar:

```text
index.html
parceiros.html
assets/
css/
js/
src/worker.js
functions/api/order-email.js
scripts/build-cloudflare.mjs
package.json
wrangler.toml
_headers
```

Não suba o zip fechado, chave do Google, arquivo `.env` nem planilha de fornecedores. O `painel-cadastro.html` pode ficar no repositório, mas o build não copia o painel para `dist/`, então ele não fica público no site.

## Tela “Configure seu aplicativo”

Use exatamente:

| Campo | Valor |
| --- | --- |
| Repositório | `kaykodevcontato-afk/ComprashopperTeste12` |
| Nome do Worker | `comprashopperteste12` |
| Comando da build | `npm run build` |
| Comando de implantação | `npx wrangler deploy` |
| Comando de preview | `npx wrangler preview` |
| Habilitar builds de preview | ligado, se quiser testar branches |
| Proteger com Cloudflare Access | **desligado** para a loja pública |
| Diretório raiz | `/` se o `index.html` estiver na raiz do repositório |
| Token de build | manter o token já selecionado na tela |

Nas **variáveis de build** dessa tela, não coloque segredos. A entrega é fixa em R$ 8,00 e não precisa de chave do Google.

Clique em **Deploy**/implantar e espere o build terminar. O Cloudflare vai mostrar um endereço `*.workers.dev`.

## Segredos depois do primeiro deploy

Com o Worker aberto no Cloudflare, vá em **Settings → Variables and Secrets** e cadastre em produção:

| Nome | Valor |
| --- | --- |
| `ALLOWED_ORIGIN` | endereço público exato, ex.: `https://comprashopperteste12.<sua-conta>.workers.dev` |

Use o endereço real mostrado pelo Cloudflare, sem barra no final. Se depois ligar o e-mail automático, cadastre também `RESEND_API_KEY` e `EMAIL_FROM`.

Depois de cadastrar ou trocar segredo, faça novo deploy: envie um commit pequeno no GitHub ou use a opção de repetir o build/deploy no painel.

## Chave do Google

1. No Google Cloud, ative a **Routes API** e o faturamento do Google Maps Platform.
2. Crie uma chave de API.
3. Restrinja a chave somente à **Routes API**.
4. Configure alerta de orçamento e limite de cota diário.
5. Cole a chave somente em **Settings → Variables and Secrets** do Worker. Nunca cole no GitHub, no `index.html`, no `js/app.js` nem nas variáveis de build.

## Testar

1. Abra o endereço `*.workers.dev`.
2. Confira se a página inicial e `parceiros.html` abrem.
3. Tente abrir `/painel-cadastro.html`: ele não deve aparecer no site publicado.
4. Adicione um produto do CompraÊ Produtos ao carrinho.
5. No carrinho e no checkout, confira a **entrega fixa de R$ 8,00** já incluída no total.
6. Confira taxa e distância. Exemplo: rota total de 3,4 km = **R$ 7,00**.
7. Se a entrega não aparecer como R$ 8,00, confira se a v1.9.6 está no GitHub e se houve novo deploy.

## Domínio próprio

Quando tiver domínio, adicione o domínio ao Worker e atualize `ALLOWED_ORIGIN` para ele, por exemplo `https://comprae.com.br`. Faça novo deploy depois da troca.

## Atualizações futuras

Cada push na branch de produção do GitHub gera novo deploy automático. Continue versionando os zips entregues, por exemplo `Comprashopper-melhorado-v1.9.6.zip`, mas a fonte oficial do projeto é o repositório.
