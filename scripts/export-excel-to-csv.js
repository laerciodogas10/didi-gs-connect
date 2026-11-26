/**
 * Script auxiliar para exportar dados do Excel para CSV
 * 
 * Este script ajuda a exportar os dados do arquivo Excel para CSV
 * que podem ser usados pelo script de migração.
 * 
 * Requer: npm install xlsx
 */

import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import XLSX from 'xlsx'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

// Caminhos
const excelPath = join(__dirname, '..', 'files', 'Folha de cálculo sem nome.xlsx')
const outputDir = join(__dirname, 'data')

// Nomes das abas - tenta múltiplos nomes possíveis
const SHEET_CLIENTES_OPTIONS = ['Respostas ao formulário 1', 'Form', 'Clientes', 'clientes']
const SHEET_PRODUTOS_OPTIONS = ['Produtos', 'produtos', 'Products']
const SHEET_VENDAS_OPTIONS = ['Vendas_DidiGas', 'vendas', 'Vendas', 'Vendas_DidiGas']

function findSheetName(workbook, options) {
  for (const option of options) {
    if (workbook.SheetNames.includes(option)) {
      return option
    }
  }
  return null
}

function exportSheetToCSV(workbook, sheetNameOptions, outputPath, displayName) {
  const sheetName = findSheetName(workbook, sheetNameOptions)
  if (!sheetName) {
    console.log(`⚠️  Aba não encontrada (tentou: ${sheetNameOptions.join(', ')})`)
    return false
  }

  const worksheet = workbook.Sheets[sheetName]
  const csv = XLSX.utils.sheet_to_csv(worksheet)
  writeFileSync(outputPath, csv, 'utf-8')
  console.log(`✅ Exportado: ${sheetName} → ${outputPath}`)
  return true
}

async function main() {
  console.log('📊 Exportando dados do Excel para CSV...\n')

  if (!existsSync(excelPath)) {
    console.error(`❌ Arquivo Excel não encontrado: ${excelPath}`)
    console.error('   Certifique-se de que o arquivo está em files/Folha de cálculo sem nome.xlsx')
    process.exit(1)
  }

  try {
    // Ler o arquivo Excel
    console.log('📖 Lendo arquivo Excel...')
    const workbook = XLSX.readFile(excelPath)

    console.log(`\n📋 Abas encontradas: ${workbook.SheetNames.join(', ')}\n`)

    // Exportar cada aba
    let exported = 0

    if (exportSheetToCSV(workbook, SHEET_CLIENTES_OPTIONS, join(outputDir, 'clientes.csv'), 'Clientes')) {
      exported++
    }

    if (exportSheetToCSV(workbook, SHEET_PRODUTOS_OPTIONS, join(outputDir, 'produtos.csv'), 'Produtos')) {
      exported++
    }

    if (exportSheetToCSV(workbook, SHEET_VENDAS_OPTIONS, join(outputDir, 'vendas.csv'), 'Vendas')) {
      exported++
    }

    console.log(`\n✨ Exportação concluída! ${exported} arquivo(s) CSV criado(s) em scripts/data/`)
    console.log('\n📝 Próximo passo: Execute "npm run migrate" para fazer o upload para o Firebase')
  } catch (error) {
    console.error('❌ Erro ao processar Excel:', error.message)
    process.exit(1)
  }
}

main()
