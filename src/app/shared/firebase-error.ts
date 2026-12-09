export function firebaseErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Falha inesperada ao acessar o Firebase.';
}
