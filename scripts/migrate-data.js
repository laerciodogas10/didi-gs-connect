/**
 * Script de migração de dados do Google Sheets para Firebase
 * 
 * Uso:
 * 1. Exporte os dados do Google Sheets para CSV
 * 2. Coloque os arquivos CSV na pasta scripts/data/
 * 3. Configure as variáveis de ambiente no .env
 * 4. Execute: npm run migrate
 */

import { initializeApp } from 'firebase/app'
import { getFirestore, collection, addDoc, Timestamp } from 'firebase/firestore'
import { readFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { parse } from 'csv-parse/sync'
import dotenv from 'dotenv'
import { resolve } from 'path'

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
if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('❌ Erro: Variáveis de ambiente do Firebase não configuradas!')
  console.error('   Verifique se o arquivo .env existe e contém todas as variáveis necessárias.')
  process.exit(1)
}

// Initialize Firebase
const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

/**
 * Clean phone number
 */
function cleanPhoneNumber(value) {
  if (!value) return ''
  let str = value.toString().replace(/\D/g, '')
  if (str.length > 11 && str.startsWith('55')) {
    str = str.substring(2)
  }
  return str
}

/**
 * Parse float value
 */
function safeFloat(value) {
  if (typeof value === 'number') return value
  if (!value) return 0
  let str = value.toString()
  if (str.includes(',')) {
    str = str.replace('R$', '').replace(/\s/g, '').replace(/\./g, '').replace(',', '.')
  } else {
    str = str.replace('R$', '').replace(/\s/g, '')
  }
  const f = parseFloat(str)
  return isNaN(f) ? 0 : f
}

/**
 * Parse date
 */
function parseDate(value) {
  if (!value) return null
  if (value instanceof Date) return Timestamp.fromDate(value)
  
  const str = value.toString().trim()
  
  // Try parsing as ISO date first
  const isoDate = new Date(str)
  if (!isNaN(isoDate.getTime())) {
    return Timestamp.fromDate(isoDate)
  }
  
  // Try MM/DD/YYYY HH:mm:ss format (from Google Sheets)
  const dateTimeMatch = str.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{1,2}):(\d{1,2})/)
  if (dateTimeMatch) {
    const [, month, day, year, hour, minute, second] = dateTimeMatch
    const date = new Date(year, month - 1, day, hour, minute, second)
    if (!isNaN(date.getTime())) {
      return Timestamp.fromDate(date)
    }
  }
  
  // Try DD/MM/YYYY format
  const dateMatch = str.match(/(\d{2})\/(\d{2})\/(\d{4})/)
  if (dateMatch) {
    const [, day, month, year] = dateMatch
    const date = new Date(year, month - 1, day)
    if (!isNaN(date.getTime())) {
      return Timestamp.fromDate(date)
    }
  }
  
  // Try YYYY-MM-DD format
  const isoMatch = str.match(/(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    const [, year, month, day] = isoMatch
    const date = new Date(year, month - 1, day)
    if (!isNaN(date.getTime())) {
      return Timestamp.fromDate(date)
    }
  }
  
  return null
}

/**
 * Migrate clients
 */
async function migrateClients(csvPath) {
  if (!existsSync(csvPath)) {
    console.log('⚠️  Arquivo de clientes não encontrado:', csvPath)
    return 0
  }

  console.log('📋 Migrando clientes...')
  const content = readFileSync(csvPath, 'utf-8')
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    relax_column_count: true,
  })

  let count = 0
  let errors = 0
  for (const record of records) {
    try {
      // Handle column names that might have line breaks or special characters
      const telefoneCol = Object.keys(record).find(k => k.includes('Telefone') || k.includes('WhatsApp'))
      const enderecoCol = Object.keys(record).find(k => k.includes('Endereço') || k.includes('Endereco'))
      const nomeCol = Object.keys(record).find(k => k.includes('Nome Completo') || k.includes('Nome'))
      const nascimentoCol = Object.keys(record).find(k => k.includes('Nascimento') || k.includes('Data de Nascimento'))
      const tipoCol = Object.keys(record).find(k => k.includes('Tipo') && !k.includes('TIPO_CLIENTE')) || 'Tipo'

      const clientData = {
        nome: (record[nomeCol] || record['Nome'] || record['nome'] || '').trim(),
        telefone: cleanPhoneNumber(record[telefoneCol] || record['Telefone'] || record['telefone'] || ''),
        nascimento: parseDate(record[nascimentoCol] || record['Nascimento'] || record['nascimento'] || ''),
        endereco: (record[enderecoCol] || record['Endereço'] || record['endereco'] || record['Endereco'] || '').trim(),
        tipo: (record[tipoCol] || record['TIPO_CLIENTE'] || 'CASA').toUpperCase().trim(),
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }

      if (!clientData.nome) continue

      await addDoc(collection(db, 'clients'), clientData)
      count++
      if (count % 10 === 0) {
        process.stdout.write(`\r   Progresso: ${count} clientes migrados...`)
      }
    } catch (error) {
      errors++
      if (errors <= 5) {
        console.error('\n❌ Erro ao migrar cliente:', error.message)
      }
    }
  }
  if (count > 0) console.log('')

  console.log(`✅ ${count} clientes migrados${errors > 0 ? ` (${errors} erros)` : ''}`)
  return count
}

/**
 * Migrate products
 */
async function migrateProducts(csvPath) {
  if (!existsSync(csvPath)) {
    console.log('⚠️  Arquivo de produtos não encontrado:', csvPath)
    return 0
  }

  console.log('📦 Migrando produtos...')
  const content = readFileSync(csvPath, 'utf-8')
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  })

  let count = 0
  let errors = 0
  for (const record of records) {
    try {
      // Determinar cor baseado no preço (lógica do sistema original)
      const preco = safeFloat(record['Preço Venda'] || record['Preço'] || record['preco'] || record['Preco'] || record['Valor'] || 0)
      let cor = 'Verde' // padrão
      if (preco >= 115) cor = 'Laranja'
      else if (preco >= 110) cor = 'Azul'
      else if (preco >= 105) cor = 'Roxo'
      else if (preco >= 100) cor = 'Verde'
      else cor = 'Agua'

      const productData = {
        nome: (record['Nome Lido'] || record['Nome'] || record['nome'] || record['Produto'] || '').trim(),
        preco: preco,
        custo: safeFloat(record['Custo'] || record['custo'] || 0),
        cor: (record['Cor'] || record['cor'] || cor).trim(),
        ativo: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      }

      if (!productData.nome || productData.preco === 0) continue

      await addDoc(collection(db, 'products'), productData)
      count++
    } catch (error) {
      errors++
      if (errors <= 5) {
        console.error('\n❌ Erro ao migrar produto:', error.message)
      }
    }
  }

  console.log(`✅ ${count} produtos migrados${errors > 0 ? ` (${errors} erros)` : ''}`)
  return count
}

/**
 * Migrate sales
 */
async function migrateSales(csvPath) {
  if (!existsSync(csvPath)) {
    console.log('⚠️  Arquivo de vendas não encontrado:', csvPath)
    return 0
  }

  console.log('💰 Migrando vendas...')
  const content = readFileSync(csvPath, 'utf-8')
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  })

  let count = 0
  let errors = 0
  for (const record of records) {
    try {
      const dataHora = parseDate(record['Data/Hora'] || record['Data'] || record['data'] || '')
      const total = safeFloat(record['Total Venda'] || record['Total'] || record['total'] || 0)
      const qtd = safeFloat(record['Qtd'] || record['qtd'] || record['Quantidade'] || 1)
      const valorUnit = safeFloat(record['Valor Unit.'] || record['Valor Unit'] || record['Preço'] || 0)
      const custoTotal = safeFloat(record['Custo Total'] || record['Custo'] || 0)
      const lucro = safeFloat(record['Lucro'] || record['lucro'] || total - custoTotal)

      const saleData = {
        clienteNome: (record['Cliente'] || record['cliente'] || '').trim(),
        telefone: cleanPhoneNumber(record['Telefone'] || record['telefone'] || ''),
        produtoNome: (record['Produto'] || record['produto'] || 'Gás P13').trim(), // Default se vazio
        qtd: qtd || 1,
        valorUnit: valorUnit || (total > 0 && qtd > 0 ? total / qtd : 0),
        total: total,
        custoTotal: custoTotal,
        lucro: lucro,
        formaPagto: (record['Forma Pagto'] || record['Forma Pagamento'] || record['Pagamento'] || 'Dinheiro').trim(),
        tipoCliente: (record['TIPO_CLIENTE'] || record['Tipo Cliente'] || 'CASA').toUpperCase().trim(),
        status: (record['Status'] || record['status'] || 'ATIVO').toUpperCase().trim(),
        latitude: (record['Latitude'] || record['latitude'] || '').trim(),
        longitude: (record['Longitude'] || record['longitude'] || '').trim(),
        createdAt: dataHora || Timestamp.now(),
        updatedAt: Timestamp.now(),
      }

      if (!saleData.clienteNome) continue

      await addDoc(collection(db, 'sales'), saleData)
      count++
      if (count % 50 === 0) {
        process.stdout.write(`\r   Progresso: ${count} vendas migradas...`)
      }
    } catch (error) {
      errors++
      if (errors <= 5) {
        console.error('\n❌ Erro ao migrar venda:', error.message)
      }
    }
  }
  if (count > 0) console.log('')

  console.log(`✅ ${count} vendas migradas${errors > 0 ? ` (${errors} erros)` : ''}`)
  return count
}

/**
 * Main migration function
 */
async function main() {
  console.log('🚀 Iniciando migração de dados...\n')

  const dataDir = join(__dirname, 'data')
  
  const clientsPath = join(dataDir, 'clientes.csv')
  const productsPath = join(dataDir, 'produtos.csv')
  const salesPath = join(dataDir, 'vendas.csv')

  try {
    const [clientsCount, productsCount, salesCount] = await Promise.all([
      migrateClients(clientsPath),
      migrateProducts(productsPath),
      migrateSales(salesPath),
    ])

    console.log('\n✨ Migração concluída!')
    console.log(`   - ${clientsCount} clientes`)
    console.log(`   - ${productsCount} produtos`)
    console.log(`   - ${salesCount} vendas`)
  } catch (error) {
    console.error('❌ Erro na migração:', error)
    process.exit(1)
  }
}

// Run migration
main().then(() => {
  console.log('\n✅ Processo finalizado')
  process.exit(0)
}).catch((error) => {
  console.error('❌ Erro fatal:', error)
  process.exit(1)
})
