import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './config'
import { localDateKey } from '../../utils/formatters'

// Feriado local (municipal, estadual): o link de pedidos (api/pedido.js) usa
// o horário de domingo no dia gravado aqui. Feriados nacionais já são automáticos.
const DOC_PATH = 'settings/feriado'

export async function isTodayLocalHoliday(): Promise<boolean> {
  const snap = await getDoc(doc(db, DOC_PATH))
  return snap.exists() && snap.data().data === localDateKey(new Date())
}

export async function setTodayLocalHoliday(holiday: boolean): Promise<void> {
  if (holiday) await setDoc(doc(db, DOC_PATH), { data: localDateKey(new Date()) })
  else await deleteDoc(doc(db, DOC_PATH))
}
