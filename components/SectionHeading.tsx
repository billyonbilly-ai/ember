export interface SectionHeadingProps {
  title: string;
  hint?: string;
}

export function SectionHeading({ title, hint }: SectionHeadingProps) {
  return (
    <div className="mb-3 mt-8 flex flex-col gap-0.5 px-1 first:mt-0">
      <h2 className="text-[20px] text-text">{title}</h2>
      {hint ? <p className="text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}
