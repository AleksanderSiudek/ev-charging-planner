interface Props {
  label: string;
  height?: number;
}

export default function LoadingBlock({ label, height = 160 }: Props) {
  return (
    <div role="status" aria-busy="true" aria-label={label}>
      <div className="skeleton" style={{ height }} aria-hidden="true" />
    </div>
  );
}
