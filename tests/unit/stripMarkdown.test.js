import { stripMarkdown } from '../../src/utils/stripMarkdown.js';

test('strip basic markdown', () => {
  const input = `# Title\n## Subheading\n- **Bold** item\n* italic* item\n> quote\n`;
  const output = stripMarkdown(input);
  expect(output).toBe('Title\nSubheading\nBold item\nitalic* item\nquote');
});
