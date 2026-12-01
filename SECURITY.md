# Segurança

## Reportar uma vulnerabilidade

Não abra issue pública. Use o [relato privado de vulnerabilidades do GitHub](../../security/advisories/new) deste repositório. Esperamos responder em alguns dias.

## Modelo de ameaça

- O app roda 100% no navegador, sem backend e sem telemetria.
- A chave de API do LLM (opcional) fica no `localStorage`. Qualquer XSS na página poderia lê-la. Recomendamos uma chave dedicada, com limite de gasto, e nunca uma chave de produção.
- A chave só é enviada ao provedor configurado, e o adapter recusa enviá-la por `http://` para hosts que não sejam `localhost`.
- O Anthropic é chamado direto do navegador (cabeçalho `anthropic-dangerous-direct-browser-access`), o que expõe a chave ao próprio navegador por definição.
- A resposta do aluno vai ao LLM como dado dentro de `<resposta>`, e o prompt manda ignorar instruções ali. Isso reduz, mas não elimina, o risco de injeção de prompt no juiz.

## Escopo

Vale: XSS, vazamento de chave, envio da chave a destino inesperado. Não vale: abuso de uma chave que o próprio usuário colou.
