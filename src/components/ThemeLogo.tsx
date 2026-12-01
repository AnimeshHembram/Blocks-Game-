import { useTheme } from '../themes/ThemeContext';
import { PAINT } from '../themes/toy/skin';

const TOY_ORDER = ['Z', 'O', 'I', 'S', 'T', 'L', 'J', 'Z', 'O'] as const;

/** The game's name, drawn the way each theme would print it. */
export function ThemeLogo() {
  const { theme } = useTheme();

  if (theme.id === 'toy') {
    // Letter cubes, the kind every toy box has.
    return (
      <h1 className="toy-logo" aria-label="Prismfall">
        {['PRISM', 'FALL'].map((word, w) => (
          <span key={word} className="toy-word" aria-hidden="true">
            {word.split('').map((ch, j) => {
              const i = w * 5 + j;
              return (
                <span key={i} className="toy-cube" style={{ ['--paint' as string]: PAINT[TOY_ORDER[i]], ['--i' as string]: i }}>
                  {ch}
                </span>
              );
            })}
          </span>
        ))}
      </h1>
    );
  }

  return (
    <h1 className="pocket-logo" aria-label="Prismfall">
      <span aria-hidden="true">Prismfall</span>
    </h1>
  );
}
