# Script de Migração de Dados

Este script migra dados do Google Sheets para o Firebase Firestore.

## ⚠️ IMPORTANTE: Habilitar Firestore Primeiro!

**Antes de executar a migração, você DEVE habilitar o Firestore Database no Firebase:**

1. Acesse: https://console.firebase.google.com/
2. Selecione o projeto **didi-gas**
3. No menu lateral, clique em **"Firestore Database"**
4. Se aparecer "Criar banco de dados", clique nele
5. Escolha:
   - **Modo de produção** (recomendado) ou **Modo de teste**
   - **Localização**: `southamerica-east1` (São Paulo) ou outra próxima
6. Clique em **"Habilitar"**
7. Configure as regras de segurança (use o arquivo `firestore.rules`)

**Sem isso, a migração falhará com erro `PERMISSION_DENIED`!**

## Pré-requisitos

1. ✅ **Firestore habilitado** (veja acima)

2. Exporte os dados do Google Sheets para CSV:
   - Aba "Respostas ao formulário 1" → `clientes.csv`
   - Aba "Produtos" → `produtos.csv`
   - Aba "Vendas_DidiGas" → `vendas.csv`

3. Coloque os arquivos CSV na pasta `scripts/data/`

4. Configure as variáveis de ambiente no arquivo `.env`:
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```

## Execução

```bash
# Executar migração
npm run migrate
```

O script mostrará:
- Progresso em tempo real
- Total de registros migrados por tipo
- Erros (se houver, limitado a 5 por tipo para não poluir o console)

## Estrutura dos CSV

### clientes.csv
Colunas esperadas:
- Nome (ou nome)
- Telefone (ou telefone)
- Nascimento (ou Data de Nascimento)
- Endereço (ou endereco, Endereco)
- Tipo (ou tipo, TIPO_CLIENTE)

### produtos.csv
Colunas esperadas:
- Nome (ou nome, Produto)
- Preço (ou preco, Preco, Valor)
- Custo (ou custo)
- Cor (ou cor)

### vendas.csv
Colunas esperadas:
- Data/Hora (ou Data, data)
- Cliente (ou cliente)
- Telefone (ou telefone)
- Produto (ou produto)
- Qtd (ou qtd, Quantidade)
- Forma Pagto (ou Forma Pagamento, Pagamento)
- Valor Unit. (ou Valor Unit, Preço)
- Total Venda (ou Total, total)
- Custo Total (ou Custo)
- Lucro (ou lucro)
- TIPO_CLIENTE (ou Tipo Cliente)
- Status (ou status)
- Latitude (ou latitude)
- Longitude (ou longitude)

## Notas

- O script valida e limpa os dados automaticamente
- Telefones são normalizados (removem código do país se presente)
- Valores monetários são convertidos de formato brasileiro
- Datas são convertidas para Timestamp do Firestore
- Erros são logados mas não interrompem a migração
