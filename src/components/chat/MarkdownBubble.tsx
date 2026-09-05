import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "../../styles/markdown.css";

interface Props {
  content: string;
}

export default function MarkdownBubble({ content }: Props) {
  return (
    <div className="markdown-bubble">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: (props) => <a {...props} target="_blank" rel="noopener noreferrer" />,
          pre: (props) => <pre {...props} className="overflow-auto border border-zinc-700 bg-zinc-900 p-3" />,
        }}
      >
        {content}
      </Markdown>
    </div>
  );
}
