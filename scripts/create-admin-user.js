/**
 * Script para criar usuário admin no Firebase Authentication
 * 
 * Uso:
 * 1. Configure as variáveis de ambiente no .env
 * 2. Execute: npm run create-admin
 * 
 * Nota: Este script cria o usuário usando o cliente SDK.
 * Para produção, considere usar Firebase Admin SDK.
 */

import { initializeApp } from 'firebase/app'
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth'
import { readFileSync, existsSync } from 'fs'
import { join, dirname, resolve } from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

// Load environment variables
const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = resolve(__dirname, '..')
dotenv.config({ path: join(rootDir, '.env') })

// Firebase config (from environment variables)
const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.VITE_FIREBASE_APP_ID,
}

// Validate config
if (!firebaseConfig.apiKey || !firebaseConfig.authDomain) {
  console.error('❌ Erro: Variáveis de ambiente do Firebase não configuradas!')
  console.error('Verifique se o arquivo .env existe e contém todas as variáveis necessárias.')
  process.exit(1)
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const auth = getAuth(app)

async function createAdminUser() {
  const email = 'didigas@admin.com'
  const password = '12345678'

  try {
    console.log('🔐 Criando usuário admin...')
    console.log('Email:', email)
    
    const userCredential = await createUserWithEmailAndPassword(auth, email, password)
    
    console.log('✅ Usuário admin criado com sucesso!')
    console.log('User ID:', userCredential.user.uid)
    console.log('Email:', userCredential.user.email)
    console.log('\n📝 Você pode fazer login com:')
    console.log('   Email: didigas@admin.com')
    console.log('   Senha: 12345678')
    process.exit(0)
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
      console.log('ℹ️  Usuário admin já existe com este email.')
      console.log('   Email: didigas@admin.com')
      console.log('   Senha: 12345678')
      process.exit(0)
    } else if (error.code === 'auth/weak-password') {
      console.error('❌ Erro: A senha é muito fraca. Use uma senha com pelo menos 6 caracteres.')
      process.exit(1)
    } else if (error.code === 'auth/invalid-email') {
      console.error('❌ Erro: Email inválido.')
      process.exit(1)
    } else {
      console.error('❌ Erro ao criar usuário admin:', error.message)
      console.error('Código do erro:', error.code)
      process.exit(1)
    }
  }
}

createAdminUser()
