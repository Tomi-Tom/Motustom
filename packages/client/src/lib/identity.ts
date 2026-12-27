/**
 * Ce que cette machine retient entre deux visites.
 *
 * Le pseudo, pour ne pas le retaper, et les jetons de reprise, un par table.
 * Rien d'autre : ni score, ni historique, ni identifiant de suivi.
 */

const NAME_KEY = 'motustom.name';
const TOKEN_PREFIX = 'motustom.token.';

/** Le stockage peut manquer : navigation privée, réglage strict, iframe. */
function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadName(): string {
  return store()?.getItem(NAME_KEY) ?? '';
}

export function saveName(name: string): void {
  store()?.setItem(NAME_KEY, name.trim().slice(0, 16));
}

export function loadToken(code: string): string | undefined {
  return store()?.getItem(TOKEN_PREFIX + code.toUpperCase()) ?? undefined;
}

export function saveToken(code: string, token: string): void {
  store()?.setItem(TOKEN_PREFIX + code.toUpperCase(), token);
}

/** On part volontairement : garder le jeton ferait reprendre la place tout seul. */
export function forgetToken(code: string): void {
  store()?.removeItem(TOKEN_PREFIX + code.toUpperCase());
}

/** Au téléphone : l'alphabet en grandes touches plutôt que le clavier de la langue. */
const TOUCHES_KEY = 'motustom.touches';

export function loadTouches(): boolean {
  return store()?.getItem(TOUCHES_KEY) === 'grandes';
}

export function saveTouches(grandes: boolean): void {
  if (grandes) store()?.setItem(TOUCHES_KEY, 'grandes');
  else store()?.removeItem(TOUCHES_KEY);
}
