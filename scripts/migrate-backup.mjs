import { config } from 'dotenv'
import { initializeApp } from 'firebase/app'
import { getFirestore, writeBatch, doc, Timestamp } from 'firebase/firestore'
import { existsSync, readFileSync } from 'node:fs'

config({ path: '.env.migration.local' })

const requiredKeys = [
  'DEST_FIREBASE_API_KEY',
  'DEST_FIREBASE_AUTH_DOMAIN',
  'DEST_FIREBASE_PROJECT_ID',
  'DEST_FIREBASE_STORAGE_BUCKET',
  'DEST_FIREBASE_MESSAGING_SENDER_ID',
  'DEST_FIREBASE_APP_ID',
]

const missingKeys = requiredKeys.filter((key) => !process.env[key])
if (missingKeys.length > 0) {
  throw new Error(
    `Credenciais ausentes: ${missingKeys.join(', ')}. Crie .env.migration.local com os dados do novo Firebase.`
  )
}

const firebaseConfig = {
  apiKey: process.env.DEST_FIREBASE_API_KEY,
  authDomain: process.env.DEST_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.DEST_FIREBASE_PROJECT_ID,
  storageBucket: process.env.DEST_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.DEST_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.DEST_FIREBASE_APP_ID,
}

const backupDir = 'backup-didi-gas'
const collections = ['clients', 'products', 'sales', 'settings']
const overwrite = process.env.MIGRATION_OVERWRITE === 'true'

if (!existsSync(backupDir)) {
  throw new Error(`Pasta de backup não encontrada: ${backupDir}`)
}

if (overwrite) {
  console.warn('ATENÇÃO: MIGRATION_OVERWRITE=true permite substituir documentos existentes.')
} else {
  console.log('Modo seguro: documentos existentes serão preservados.')
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

function convertValue(value) {
  if (!value || typeof value !== 'object') return value

  if (typeof value.seconds === 'number' && typeof value.nanoseconds === 'number') {
    return Timestamp.fromMillis(value.seconds * 1000 + Math.floor(value.nanoseconds / 1e6))
  }

  if (Array.isArray(value)) return value.map(convertValue)

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [key, convertValue(nestedValue)])
  )
}

async function migrateCollection(collectionName) {
  const filePath = `${backupDir}/${collectionName}.json`
  if (!existsSync(filePath)) {
    console.log(`- ${collectionName}: arquivo não encontrado, ignorando.`)
    return 0
  }

  const records = JSON.parse(readFileSync(filePath, 'utf8'))
  let migrated = 0

  for (let start = 0; start < records.length; start += 450) {
    const batch = writeBatch(db)
    const chunk = records.slice(start, start + 450)

    chunk.forEach((record, index) => {
      const { id, ...data } = record
      if (!id) throw new Error(`${collectionName}[${start + index}] não possui id`)
      const reference = doc(db, collectionName, id)
      batch.set(reference, convertValue(data), { merge: !overwrite })
    })

    await batch.commit()
    migrated += chunk.length
    console.log(`  ${collectionName}: ${migrated}/${records.length}`)
  }

  return migrated
}

let total = 0
for (const collectionName of collections) {
  console.log(`Migrando ${collectionName}...`)
  total += await migrateCollection(collectionName)
}

console.log(`Migração concluída: ${total} documentos processados.`)
