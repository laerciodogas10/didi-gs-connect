# WhatsApp do gás → contatos novos no app

O número do gás continua no **WhatsApp Business do celular**, com as notificações de sempre.
Pela **Coexistência** da Meta (API oficial), cada mensagem recebida também chega ao sistema:

1. `api/whatsapp.js` recebe a mensagem (webhook da Meta, assinatura conferida).
2. Se o número já é cliente, não faz nada.
3. Se é número novo, guarda a conversa em `whatsappContatos/{telefone}`, pede ao Claude
   nome e endereço e avisa no Telegram.
4. No app, em **Cadastro → Contatos novos do WhatsApp**, toque em **CADASTRAR** (o formulário
   vem preenchido para conferir) ou **IGNORAR**.

O sistema **só lê**: nunca envia mensagem, nunca marca como lida e não aparece como "online".

## Configuração (uma vez só)

### 1. Meta
1. **business.facebook.com**: portfólio empresarial "Didi Gás".
2. **developers.facebook.com → Meus apps → Criar app**, caso de uso WhatsApp, ligado ao portfólio.
3. **Configurações do app → Básico**: anote o **ID do app** e a **Chave secreta do app**.
   Preencha a URL da política de privacidade e o domínio do app (o da Vercel).
4. **Login do Facebook para Empresas → Configurações → Criar configuração**, do tipo
   cadastro incorporado do WhatsApp (*WhatsApp Embedded Signup*). Anote o **ID da configuração**.
   Em *Domínios permitidos para o SDK do JavaScript*, coloque o domínio da Vercel (com https).
5. **WhatsApp → Configuração → Webhook**:
   - URL de retorno: `https://SEU-DOMINIO/api/whatsapp`
   - Token de verificação: o mesmo valor de `WHATSAPP_VERIFY_TOKEN` (invente uma senha longa)
   - Campos assinados: `messages` e `smb_message_echoes`
6. Publique o app (modo **Ativo**): em modo de desenvolvimento a Meta só manda webhooks de teste.

⚠️ **Não** use "Adicionar número de telefone" no painel da Meta com o número do gás:
isso tira o número do WhatsApp Business do celular. Ele entra só pelo botão do app (passo 4).

### 2. Vercel (Settings → Environment Variables) e novo deploy

| Variável | Valor |
|---|---|
| `WHATSAPP_VERIFY_TOKEN` | a senha inventada no passo 1.5 |
| `WHATSAPP_APP_SECRET` | Chave secreta do app (passo 1.3) |
| `META_APP_ID` | ID do app (passo 1.3) |
| `VITE_META_APP_ID` | ID do app (o mesmo) |
| `VITE_META_CONFIG_ID` | ID da configuração (passo 1.4) |
| `ANTHROPIC_API_KEY` | chave da API do Claude (console.anthropic.com) |

Sem `ANTHROPIC_API_KEY` os contatos chegam do mesmo jeito, só sem nome e endereço sugeridos.

### 3. Regras do Firestore
Publique o `firestore.rules` (Firebase → Firestore → Regras): ele abre `whatsappContatos`
e `whatsappConfig` só para quem tem login no app.

### 4. Ligar o número
No app: **Configurações → WhatsApp do gás → Conectar WhatsApp**. Siga as telas da Meta e,
quando aparecer o QR code, leia com o **WhatsApp Business do iPhone**
(Configurações → Dispositivos conectados, ou o aviso que aparece no app).

## Cuidados
- Abra o WhatsApp Business no celular pelo menos a cada 14 dias, senão a Meta desliga a ligação.
- Depois da ligação, alguns recursos do app ficam limitados (mensagens temporárias,
  visualização única, listas de transmissão).
- Custo: receber mensagens pela API não é cobrado pela Meta. O Claude custa centavos por
  contato novo (uma leitura curta a cada mensagem recebida de número que não é cliente).
