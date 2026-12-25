import type { PlayProps } from '../bits.tsx';

export function PatchStep({ id, onDone }: PlayProps & { id: string }) {
  return (
    <button className="btn" onClick={() => onDone(true)}>
      {id}
    </button>
  );
}
