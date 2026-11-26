# ⚠️ IMPORTANTE: Habilitar Firestore antes da Migração

## Erro Atual
O script está falhando com `PERMISSION_DENIED` porque a **API do Cloud Firestore não está habilitada** no projeto Firebase.

## Passos para Resolver

### 1. Habilitar Firestore Database

1. Acesse: https://console.firebase.google.com/
2. Selecione o projeto **didi-gas**
3. No menu lateral esquerdo, clique em **"Firestore Database"**
4. Se aparecer "Criar banco de dados", clique nele
5. Escolha:
   - **Modo de produção** (recomendado) ou **Modo de teste** (para desenvolvimento)
   - **Localização**: Escolha `southamerica-east1` (São Paulo) ou outra próxima
6. Clique em **"Habilitar"**

### 2. Configurar Regras de Segurança

Após criar o banco:

1. Vá em **Firestore Database** > **Regras**
2. Cole o conteúdo do arquivo `firestore.rules` (já está no projeto)
3. Clique em **"Publicar"**

### 3. Executar Migração

Após habilitar o Firestore, execute:

```bash
npm run migrate
```

## Estrutura dos Dados

Os arquivos CSV já foram exportados do Excel e estão em `scripts/data/`:
- ✅ `clientes.csv` - 147 clientes
- ✅ `produtos.csv` - 11 produtos  
- ✅ `vendas.csv` - 1052 vendas

## Progresso da Migração

O script mostrará:
- Progresso em tempo real
- Total de registros migrados
- Erros (se houver)

Aguarde alguns minutos para a migração completa, especialmente para as vendas.
