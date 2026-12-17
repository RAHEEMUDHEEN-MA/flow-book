import { useId, type ReactElement } from 'react';

/**
 * The Flow Book mark: the app icon's shape in one colour (it takes the text colour round it). A notebook page with
 * three binding coils, cut by a wave, with a bookmark tail. The full-colour version, on white, is the app icon.
 */
export function Mark({ size = 28, className }: { size?: number; className?: string }): ReactElement {
  const id = useId();
  const width = (size * 250) / 353;
  return (
    <svg className={className} width={width} height={size} viewBox="136 77 250 353" fill="currentColor" aria-hidden="true" focusable="false">
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="136" y="77" width="250" height="353">
          <rect x="136" y="77" width="250" height="353" fill="#fff" />
          {[175, 245, 315].map((x) => (
            <rect key={x} x={x} y="87" width="22" height="50" rx="11" fill="#000" stroke="#000" strokeWidth="10" />
          ))}
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <path d="M146 112h220a10 10 0 0 1 10 10v102c-56-46-96 42-150 0S156 196 146 222V122a10 10 0 0 1 10-10z" />
        <path d="M146 258c10-26 44-42 84-8s94 42 146-4V420l-115-86-115 86z" />
      </g>
      {[175, 245, 315].map((x) => (
        <rect key={x} x={x} y="87" width="22" height="50" rx="11" />
      ))}
    </svg>
  );
}
