# CompraÊ — GitHub + Cloudflare Worker (v1.6.2)

O projeto continua no **GitHub** (`kaykodevcontato-afk/ComprashopperTeste12`). O **Cloudflare Worker** `comprashopperteste12` publica o site a partir do repositório, serve os arquivos estáticos de `dist/` e roda `/api/delivery-quote` e `/api/order-email` com os segredos escondidos no servidor.

## Antes de clicar em Deploy

Suba a **v1.6.2** no GitHub. Na raiz do repositório precisam estar:

```text
index.html
parceiros.html
assets/
css/
js/
src/worker.js
functions/api/delivery-quote.js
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

Nas **variáveis de build** dessa tela, não coloque a chave do Google. Variável de build só existe durante a compilação e não fica disponível para o cálculo de entrega quando o cliente usa o site. Se houver uma linha de variável vazia, apague a linha ou deixe sem cadastrar variável de build.

Clique em **Deploy**/implantar e espere o build terminar. O Cloudflare vai mostrar um endereço `*.workers.dev`.

## Segredos depois do primeiro deploy

Com o Worker aberto no Cloudflare, vá em **Settings → Variables and Secrets** e cadastre em produção:

| Nome | Valor |
| --- | --- |
| `GOOGLE_MAPS_API_KEY` | chave secreta da Google Maps Routes API, marcada como secret/encrypt |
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
5. No checkout, informe um endereço real de Arcoverde e clique em **Calcular entrega**.
6. Confira taxa e distância. Exemplo: rota total de 3,4 km = **R$ 7,00**.
7. Se aparecer “entrega a confirmar”, confira se a v1.6.2 está no GitHub, se `GOOGLE_MAPS_API_KEY` e `ALLOWED_ORIGIN` estão em Variables and Secrets e se houve novo deploy depois de cadastrar.

## Domínio próprio

Quando tiver domínio, adicione o domínio ao Worker e atualize `ALLOWED_ORIGIN` para ele, por exemplo `https://comprae.com.br`. Faça novo deploy depois da troca.

## Atualizações futuras

Cada push na branch de produção do GitHub gera novo deploy automático. Continue versionando os zips entregues, por exemplo `Comprashopper-melhorado-v1.6.2.zip`, mas a fonte oficial do projeto é o repositório.
