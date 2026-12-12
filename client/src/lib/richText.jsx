/** Renders admin text: new lines become line breaks and *starred* words are highlighted. */
export default function richText(text) {
  return text.split('\n').map((line, row) => (
    <span key={row}>
      {row > 0 && <br />}
      {line.split(/\*([^*]+)\*/).map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))}
    </span>
  ));
}
