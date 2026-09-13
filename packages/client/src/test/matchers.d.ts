/**
 * Les matchers de jest-dom (`toHaveClass`, `toHaveTextContent`…), pour le
 * vérificateur de types seulement.
 *
 * Ils sont chargés à l'exécution par la mise en scène commune de
 * `@tombp/arcade/test`, qui vit hors de `src/` : `tsc` ne la voit pas, et sans
 * cette ligne il tient chaque matcher pour inconnu.
 */
import '@testing-library/jest-dom/vitest';
