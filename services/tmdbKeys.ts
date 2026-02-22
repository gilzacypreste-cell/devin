/**
 * TMDB API — Rotação de chaves (API limitada)
 * Alterna entre tokens quando atinge rate limit (429).
 */

const ENV_TOKEN = import.meta.env.VITE_TMDB_READ_TOKEN as string | undefined;

/** Tokens de leitura (Bearer) — ordem: env primeiro, fallbacks depois */
const READ_TOKENS: string[] = [
  ENV_TOKEN,
  'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiI0YjEyZDUzZDRjOWEyOTljZDFiNWI0MjVlZTI2MzM2YSIsIm5iZiI6MTc2NTYzMzc2MC43NjQ5OTk5LCJzdWIiOiI2OTNkNmVlMDFiMDAwODRjNjk4M2U1NTUiLCJzY29wZXMiOlsiYXBpX3JlYWQiXSwidmVyc2lvbiI6MX0.o3TOssJuZFIPY6bD4qk2gtyRXKJVYEGU24n4Q8ROZCY',
].filter(Boolean) as string[];

let currentIndex = 0;

/** Retorna o token atual (round-robin para distribuir carga) */
export function getCurrentToken(): string {
  if (READ_TOKENS.length === 0) {
    throw new Error('TMDB: Nenhum token configurado. Defina VITE_TMDB_READ_TOKEN no .env');
  }
  return READ_TOKENS[currentIndex];
}

/** Avança para o próximo token (chamado em 429) */
export function nextToken(): void {
  currentIndex = (currentIndex + 1) % READ_TOKENS.length;
  if (import.meta.env.DEV) {
    console.warn(`[TMDB] Rate limit — alternando para token ${currentIndex + 1}/${READ_TOKENS.length}`);
  }
}

/** Headers para fetch TMDB com o token atual */
export function getFetchOptions(): { method: string; headers: Record<string, string> } {
  return {
    method: 'GET',
    headers: {
      accept: 'application/json',
      Authorization: `Bearer ${getCurrentToken()}`,
    },
  };
}

/** Quantidade de tokens disponíveis */
export function getTokenCount(): number {
  return READ_TOKENS.length;
}
