import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  Timestamp,
  QueryConstraint,
} from 'firebase/firestore'
import { db } from './config'

type Writable<T> = Partial<Omit<T, 'id' | 'createdAt' | 'updatedAt'>>

export async function getDocument<T>(collectionName: string, id: string): Promise<T | null> {
  const docSnap = await getDoc(doc(db, collectionName, id))
  return docSnap.exists() ? ({ id: docSnap.id, ...docSnap.data() } as T) : null
}

export async function getDocuments<T>(
  collectionName: string,
  constraints: QueryConstraint[] = []
): Promise<T[]> {
  const querySnapshot = await getDocs(query(collection(db, collectionName), ...constraints))
  return querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() })) as T[]
}

/** Firestore recusa campos undefined */
function withoutUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined)) as Partial<T>
}

/** Campos de um documento novo, como todo documento criado pelo app é gravado */
export function newDocumentFields<T>(data: Writable<T>, createdAt: Date = new Date()) {
  const timestamp = Timestamp.fromDate(createdAt)
  return { ...withoutUndefined(data), createdAt: timestamp, updatedAt: timestamp }
}

/** createdAt pode vir de fora (vendas importadas da planilha guardam a data original) */
export async function addDocument<T>(
  collectionName: string,
  data: Writable<T>,
  createdAt: Date = new Date()
): Promise<string> {
  const docRef = await addDoc(collection(db, collectionName), newDocumentFields(data, createdAt))
  return docRef.id
}

export async function updateDocument<T>(
  collectionName: string,
  id: string,
  data: Writable<T>
): Promise<void> {
  await updateDoc(doc(db, collectionName, id), {
    ...withoutUndefined(data),
    updatedAt: Timestamp.now(),
  })
}

export async function deleteDocument(collectionName: string, id: string): Promise<void> {
  await deleteDoc(doc(db, collectionName, id))
}
