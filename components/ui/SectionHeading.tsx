export type SectionHeadingProps = {
  /** One dark sentence. */
  title: string;
  /** One grey sentence at the same size. */
  lead?: string;
  id?: string;
  as?: "h1" | "h2";
  className?: string;
};

export function SectionHeading({ title, lead, id, as: Tag = "h2", className }: SectionHeadingProps) {
  return (
    <Tag id={id} className={`section-heading${className ? ` ${className}` : ""}`}>
      <span>{title}</span>
      {lead ? <span className="section-heading-lead">{lead}</span> : null}
    </Tag>
  );
}
