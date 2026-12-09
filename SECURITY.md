# Segurança

## Reportar uma vulnerabilidade

Não abra issue pública. Use o [relato privado de vulnerabilidades do GitHub](../../security/advisories/new) deste repositório. Esperamos responder em alguns dias.

## Modelo de ameaça

- O app não coleta telemetria. O núcleo roda no navegador, sem backend.
- O modo aberto usa um servidor local Node (`npm run start`) que escuta só em `127.0.0.1`, rejeita `Host` que não seja local e `Origin` de outro site, e exige `content-type: application/json` nos POST/PUT. Ele grava a chave em `data/config.json` (permissão 0600) e nunca a devolve em resposta, log ou erro.
- A chave de API do LLM (opcional) fica no `localStorage` em qualquer modo. No modo aberto, ela fica também no servidor local. Qualquer XSS na página poderia ler a cópia do navegador. Recomendamos uma chave dedicada, com limite de gasto, e nunca uma chave de produção.
- A chave só é enviada ao provedor configurado, e o adapter recusa enviá-la por `http://` para hosts que não sejam `localhost`.
- O Anthropic é chamado direto do navegador (cabeçalho `anthropic-dangerous-direct-browser-access`), o que expõe a chave ao próprio navegador por definição.
- A resposta do aluno vai ao LLM como dado dentro de `<resposta>`, e o prompt manda ignorar instruções ali. Isso reduz, mas não elimina, o risco de injeção de prompt no juiz.

## Escopo

Vale: XSS, vazamento de chave, envio da chave a destino inesperado, acesso ao servidor local a partir de outro site ou de outra máquina. Não vale: abuso de uma chave que o próprio usuário colou.
