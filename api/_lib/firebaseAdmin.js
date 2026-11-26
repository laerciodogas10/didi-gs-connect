import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

// FIREBASE_SERVICE_ACCOUNT: o JSON inteiro da chave da conta de serviço
// (Firebase > Configurações do projeto > Contas de serviço > Gerar nova chave).
// O Admin SDK ignora as regras do Firestore, por isso só roda aqui no servidor.
export function adminDb() {
  if (getApps().length === 0) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT não configurada')
    initializeApp({ credential: cert(JSON.parse(raw)) })
  }
  return getFirestore()
}
