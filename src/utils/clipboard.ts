/** Texto da área de transferência; se o navegador não deixar, explica como colar à mão */
export async function readClipboard(): Promise<string> {
  try {
    return await navigator.clipboard.readText()
  } catch (error) {
    console.error('Error reading clipboard:', error)
    alert('Toque e segure no campo para escolher Colar.')
    return ''
  }
}
