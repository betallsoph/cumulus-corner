export interface CountdownProps {
  /** Chuỗi đã định dạng, ví dụ 04:52. */
  text: string;
  className?: string;
}

export function Countdown({ text, className = "" }: CountdownProps) {
  return <span className={`tabular ${className}`.trim()}>{text}</span>;
}