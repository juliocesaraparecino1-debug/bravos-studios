# Loja do site: como ligar login e pagamento

O site novo (`site/index.html`) já tem catálogo, carrinho, login e checkout. O site anterior ficou em `site/v1.html`.

## Onde fica cada coisa
- `site/data/produtos.json`: catálogo (nomes, preços, fotos, categorias). **Os preços são fictícios.** O painel administrativo futuro deve editar este arquivo, ou a tabela que o substituir. A função de pagamento confere os preços aqui, então mudar o preço no navegador não muda o valor cobrado.
- `site/img/produtos/` e `site/img/portfolio/`: fotos geradas a partir das artes de exemplo (Navalha Club, Brasa Burger, Açaí da Vila são clientes fictícios). Troque por fotos de trabalhos reais quando tiver.
- `netlify/functions/gemini.mjs`: rota `/api/gemini` (só para quem está logado) que chama o Gemini com a chave guardada na Netlify.
- `netlify/functions/checkout.mjs`: confere o login, recalcula o total e cria a cobrança no Asaas.

## Para ligar (uma vez)
1. **Supabase (login)**: crie um projeto, pegue a URL e a chave `anon` em Project Settings → API e cole em `site/js/config.js` (`supabaseUrl` e `supabaseAnonKey`). Em Authentication → URL Configuration, coloque `https://bravosstudio.digital` como Site URL.
2. **Netlify → Site configuration → Environment variables**:
   - `ASAAS_API_KEY`: chave da API do Asaas (comece pela do sandbox)
   - `ASAAS_BASE_URL`: deixe vazio para sandbox; em produção use `https://api.asaas.com/v3`
   - `SUPABASE_URL` e `SUPABASE_ANON_KEY`: os mesmos valores do passo 1
   - `GEMINI_API_KEY`: chave do Google AI Studio, marcada como **secret** (usada só pela função `/api/gemini`, nunca vai para o navegador)
   - `GEMINI_MODEL`: opcional; padrão `gemini-2.5-flash`
3. Faça um novo deploy.

Enquanto o login não estiver configurado, as páginas Entrar e Finalizar compra mostram um aviso e mandam o cliente para o WhatsApp.
