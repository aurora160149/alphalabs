/**
 * 将专栏正文拆块渲染：支持以「## 」开头的二级标题段、以及以「- 」开头的列表段。
 */
export function ArticleBody({ body }: { body: string }) {
  const blocks = body
    .split(/\n\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-8">
      {blocks.map((block, i) => (
        <ArticleBlock key={`b-${i}`} block={block} />
      ))}
    </div>
  );
}

function ArticleBlock({ block }: { block: string }) {
  const lines = block.split("\n");
  const first = lines[0]?.trim() ?? "";

  if (first.startsWith("## ")) {
    const heading = first.slice(3).trim();
    const rest = lines
      .slice(1)
      .join("\n")
      .trim();
    return (
      <section className="space-y-4">
        <h2 className="border-b border-slate-700/80 pb-2 text-xl font-semibold tracking-tight text-slate-100">
          {heading}
        </h2>
        {rest ? <p className="whitespace-pre-wrap leading-relaxed text-slate-300">{rest}</p> : null}
      </section>
    );
  }

  const listLines = lines.map((l) => l.trim()).filter(Boolean);
  const isBulletList = listLines.length > 0 && listLines.every((l) => /^[-•]\s+/.test(l));

  if (isBulletList) {
    return (
      <ul className="list-disc space-y-2.5 pl-6 leading-relaxed text-slate-300 marker:text-amber-500/70">
        {listLines.map((l, j) => (
          <li key={j} className="whitespace-pre-wrap pl-1">
            {l.replace(/^[-•]\s+/, "")}
          </li>
        ))}
      </ul>
    );
  }

  return <p className="whitespace-pre-wrap leading-relaxed text-slate-300">{block}</p>;
}
