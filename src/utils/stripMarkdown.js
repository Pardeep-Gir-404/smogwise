// Utility to strip simple markdown formatting from Gemini output.
export function stripMarkdown(text) {
  return text
    .replace(/^[-*]\s+/gm, '') // remove leading list markers
    .replace(/^##?\s*/gm, '') // remove headings
    .replace(/\*\*(.*?)\*\*/g, '$1') // bold
    .replace(/`([^`]+)`/g, '$1') // inline code
    .replace(/^>\s*/gm, '') // blockquotes
    .trim();
}
