# Didi Gás - Sistema de Gestão de Vendas

Sistema de gestão de vendas de gás desenvolvido como Progressive Web App (PWA) para facilitar o registro de vendas, controle de clientes e análise de estatísticas.

## 📋 Índice

- [Sobre o Projeto](#sobre-o-projeto)
- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Pré-requisitos](#pré-requisitos)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Scripts Disponíveis](#scripts-disponíveis)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Deploy](#deploy)
- [Contribuindo](#contribuindo)
- [Licença](#licença)

## 🎯 Sobre o Projeto

Didi Gás é uma aplicação web progressiva (PWA) desenvolvida para gerenciar vendas de gás de forma eficiente. O sistema permite registrar vendas, gerenciar clientes, controlar pagamentos e visualizar estatísticas, tudo com suporte offline e sincronização automática.

## ✨ Funcionalidades

### Vendas
- ✅ Registro rápido de vendas com múltiplos produtos
- ✅ Seleção de cliente por nome ou telefone
- ✅ Gestão de endereços de entrega
- ✅ Múltiplas formas de pagamento (Dinheiro, PIX, Cartão, Fiado)
- ✅ Rastreamento de localização GPS
- ✅ Suporte offline com sincronização automática

### Clientes
- ✅ Cadastro e busca de clientes
- ✅ Gestão de múltiplos endereços por cliente
- ✅ Classificação por tipo (Casa, Comércio, etc.)
- ✅ Histórico de compras

### WhatsApp
- ✅ Contatos novos do WhatsApp do gás chegam ao Cadastro para confirmar (só leitura, API oficial da Meta). Configuração em [docs/WHATSAPP.md](docs/WHATSAPP.md)

### Gestão Financeira
- ✅ Controle de fiados (créditos)
- ✅ Baixa de pagamentos
- ✅ Cálculo automático de lucro
- ✅ Estatísticas de vendas por período
- ✅ Análise por produto e forma de pagamento

### Estatísticas
- ✅ Dashboard com resumo diário
- ✅ Análise mensal e por período
- ✅ Relatórios por produto
- ✅ Análise por tipo de cliente

### PWA
- ✅ Funciona offline
- ✅ Instalável em dispositivos móveis
- ✅ Notificações de atualização
- ✅ Interface responsiva

## 🛠 Tecnologias

### Frontend
- **React 18** - Biblioteca JavaScript para construção de interfaces
- **TypeScript** - Superset JavaScript com tipagem estática
- **Vite** - Build tool e dev server
- **React Router** - Roteamento de páginas
- **CSS Modules** - Estilização modular

### Backend & Storage
- **Firebase Firestore** - Banco de dados NoSQL em tempo real
- **Firebase Authentication** - Autenticação de usuários
- **IndexedDB (via idb)** - Armazenamento local para modo offline

### PWA
- **Vite PWA Plugin** - Geração de service workers e manifest
- **Workbox** - Estratégias de cache e sincronização offline

### Outras
- **React Google Maps API** - Integração com mapas
- **Font Awesome** - Ícones
- **XLSX** - Exportação de dados para Excel

## 📦 Pré-requisitos

- Node.js 18+ e npm
- Conta Firebase com projeto configurado
- Chaves de API do Google Maps (opcional, para mapas)

## 🚀 Instalação

1. Clone o repositório:
```bash
git clone <repository-url>
cd didi-gas
```

2. Instale as dependências:
```bash
npm install
```

3. Configure as variáveis de ambiente (veja [Configuração](#configuração))

4. Inicie o servidor de desenvolvimento:
```bash
npm run dev
```

## ⚙️ Configuração

### Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_key
```

### Configuração do Firebase

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com/)
2. Ative o Firestore Database
3. Configure as regras de segurança (veja `firestore.rules`)
4. Configure os índices necessários (veja `firestore.indexes.json`)
5. Adicione as credenciais no arquivo de configuração do Firebase

### Primeiro Usuário Administrador

Execute o script para criar o primeiro usuário administrador:

```bash
npm run create-admin
```

## 📜 Scripts Disponíveis

```bash
# Desenvolvimento
npm run dev              # Inicia servidor de desenvolvimento

# Build
npm run build           # Compila para produção
npm run preview         # Preview da build de produção

# Utilitários
npm run lint            # Executa o linter
npm run migrate         # Migra dados de planilha para Firebase
npm run export-excel    # Exporta dados para CSV/Excel
npm run create-admin    # Cria usuário administrador
npm run generate-pwa-assets  # Gera assets PWA para iOS
```

## 📁 Estrutura do Projeto

```
didi-gas/
├── public/                 # Arquivos estáticos e assets PWA
├── src/
│   ├── components/         # Componentes React
│   │   ├── common/         # Componentes reutilizáveis
│   │   └── Vender/         # Componentes específicos de vendas
│   ├── hooks/              # Custom React hooks
│   ├── pages/              # Páginas da aplicação
│   ├── services/           # Serviços (Firebase, offline)
│   ├── types/              # Definições TypeScript
│   ├── utils/              # Funções utilitárias
│   └── styles/             # Estilos globais
├── scripts/                # Scripts de migração e utilidades
├── firestore.rules         # Regras de segurança Firestore
├── firestore.indexes.json  # Índices do Firestore
└── vite.config.ts          # Configuração do Vite
```

## 🚢 Deploy

### Firebase Hosting

1. Instale o Firebase CLI:
```bash
npm install -g firebase-tools
```

2. Faça login:
```bash
firebase login
```

3. Build do projeto:
```bash
npm run build
```

4. Deploy:
```bash
firebase deploy
```

### Outros Provedores

O projeto gera arquivos estáticos na pasta `dist/` após o build, que podem ser deployados em qualquer serviço de hospedagem estática:
- Vercel
- Netlify
- GitHub Pages
- AWS S3 + CloudFront

## 🔒 Segurança

- Autenticação obrigatória via Firebase Auth
- Regras de segurança do Firestore configuradas
- Validação de dados no cliente e servidor
- Sanitização de inputs

## 📱 PWA

O aplicativo é uma Progressive Web App completa:

- **Manifest**: Configurado para instalação em dispositivos móveis
- **Service Worker**: Cache de recursos e sincronização offline
- **Offline First**: Funciona sem conexão com sincronização automática
- **Responsivo**: Interface adaptada para mobile e desktop

## 🤝 Contribuindo

1. Faça um fork do projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📄 Licença

Este projeto é privado e de uso interno.

## 👤 Autor

**Matheus Nattan**
- Email: nanamprogrammer@gmail.com

## 🙏 Agradecimentos

- Firebase pela infraestrutura
- Comunidade React e TypeScript
- Todos os contribuidores de código aberto

---

Desenvolvido com ❤️ para facilitar a gestão de vendas de gás
