// backup.mjs
// Script simples pra baixar um backup de todas as coleções do Didi Gás
// em arquivos .json no seu computador.
//
// COMO USAR:
// 1. Coloque este arquivo dentro da pasta finance-app (na raiz, do lado do package.json)
// 2. No terminal, dentro da pasta finance-app, rode: node backup.mjs
// 3. Vai aparecer uma pasta nova chamada "backup-didi-gas" com um arquivo
//    .json pra cada coleção (clients.json, products.json, sales.json, settings.json)

import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs } from 'firebase/firestore'
import { writeFileSync, mkdirSync } from 'fs'

// Credenciais do projeto de ORIGEM (didi-gas) — de onde vamos puxar os dados
const firebaseConfig = {
  apiKey: 'AIzaSyD-2Dl6zy6JTJ9Zlux-J4WQMfhnTf0MguA',
  authDomain: 'didi-gas.firebaseapp.com',
  projectId: 'didi-gas',
  storageBucket: 'didi-gas.firebasestorage.app',
  messagingSenderId: '906333173600',
  appId: '1:906333173600:web:76064b1843a9bec3445005',
}

const COLLECTIONS = ['clients', 'products', 'sales', 'settings']

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

mkdirSync('backup-didi-gas', { recursive: true })

for (const name of COLLECTIONS) {
  console.log(`Baixando coleção "${name}"...`)
  const snap = await getDocs(collection(db, name))
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
  writeFileSync(`backup-didi-gas/${name}.json`, JSON.stringify(docs, null, 2))
  console.log(`  -> ${docs.length} documentos salvos em backup-didi-gas/${name}.json`)
}

console.log('\nBackup concluído! Confira a pasta "backup-didi-gas".')
