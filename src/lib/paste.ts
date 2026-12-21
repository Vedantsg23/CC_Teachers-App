/**
 * Marks copied elsewhere (Excel, Google Sheets, a WhatsApp message …) and
 * pasted into the marks table: each line is a student (in the table's order),
 * each tab-separated cell a column. A one-line list such as "8 7 9" or
 * "8, 7, 9" goes down the column. Names, the हजेरी क्रमांक before them and a
 * heading row are recognised and left out.
 */

const BLANK = /^(|-|–|—|ab|a|absent|गैरहजर|गैर|अनु\.?|अनुपस्थित)$/i;
const NUMBER = /^[0-9०-९]+([.,][0-9०-९]{1,2})?$/;
const ROLL = /^([0-9०-९]+)[.)]?$/;
const SEPARATOR = /^[-–—:=]$/;
const HEADER = /^(नाव|पूर्ण नाव|विद्यार्थ्याचे नाव|विद्यार्थी|name|student( name)?|क्र\.?|अ\.\s?क्र\.?|अनु\.\s?क्र\.?|हजेरी( क्र\.?| क्रमांक)?|roll( no\.?)?|sr\.?\s?no\.?)$/i;

export const isBlankMark = (s: string): boolean => BLANK.test(s.trim());
const isNumber = (s: string): boolean => NUMBER.test(s.trim());
const isLabel = (s: string): boolean => !isBlankMark(s) && !isNumber(s);
/** Part of a name: text with no digit in it (so "10/10" is a wrong mark, not a name). */
const isNameText = (s: string): boolean => isLabel(s) && !/[0-9०-९]/.test(s);
const rollNo = (s: string): number | null => {
  const m = ROLL.exec(s.trim());
  return m ? Number(m[1].replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))) : null;
};

export function parseCopied(text: string): string[][] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const filled = lines.filter((l) => l.trim());
  if (!filled.length) return [];
  // Excel / Google Sheets: tab between cells. An empty line is a student without marks, so leading ones are kept.
  if (lines.some((l) => l.includes('\t'))) return fromTable(lines.map((l) => l.split('\t').map((c) => c.trim())));
  if (filled.length === 1) {
    if (isNumber(filled[0])) return [[filled[0].trim()]]; // one mark, "8,5" too
    const { cells, named } = lineCells(filled[0]);
    return named ? [cells] : cells.map((c) => [c]); // "8 7 9" is a list for the column; "राम 8 7" one student's row
  }
  return fromLines(lines);
}

/** One typed line, e.g. "8 7 9", "३. राम शिंदे - ८ ७" or "सीता गैरहजर". */
function lineCells(line: string): { cells: string[]; named: boolean } {
  const words = line.split(/[\s,;]+/).filter(Boolean);
  let i = words.length > 1 && rollNo(words[0]) !== null && isNameText(words[1]) ? 1 : 0;
  const start = i;
  while (i < words.length && isNameText(words[i])) i++;
  if (i === start) return { cells: words, named: false };
  if (i < words.length && SEPARATOR.test(words[i])) i++;
  return { cells: words.slice(i), named: true };
}

function fromLines(lines: string[]): string[][] {
  const rows = lines.map(lineCells);
  const words = lines[0].split(/[\s,;]+/).filter(Boolean);
  // a heading line ("नाव गुण", "निरीक्षण तोंडी") — text only, above marks
  const textOnly = words.length > 0 && words.every(isNameText);
  if (textOnly && (words.some((w) => HEADER.test(w)) || rows.slice(1).some((r) => !r.named && r.cells.length))) rows.shift();
  return rows.map((r) => r.cells);
}

function fromTable(input: string[][]): string[][] {
  let rows = input;
  // a heading row: "क्र. / नाव", or column titles (no marks) above marks
  const head = rows[0];
  const titles = !head.some(isNumber) && head.some((v, c) => isLabel(v) && rows.slice(1).some((r) => isNumber(r[c] ?? '')));
  if (rows.length > 1 && (head.some((v) => HEADER.test(v)) || titles)) rows = rows.slice(1);
  const width = Math.max(0, ...rows.map((r) => r.length));
  const drop = new Set<number>();
  for (let c = 0; c < width; c++) {
    const cells = rows.map((r) => r[c] ?? '').filter((v) => !isBlankMark(v));
    if (cells.length && cells.every(isNameText)) {
      drop.add(c);
      // the हजेरी क्रमांक just before the names: 1, 2, 3 … going up
      if (c > 0 && !drop.has(c - 1)) {
        const nums = rows.map((r) => rollNo(r[c - 1] ?? ''));
        if (nums.every((n) => n !== null) && nums.every((n, k) => k === 0 || (n as number) > (nums[k - 1] as number))) drop.add(c - 1);
      }
    }
  }
  if (!drop.size) return rows;
  return rows.map((r) => r.filter((_, c) => !drop.has(c)));
}

export const isMultiCell = (grid: string[][]): boolean => grid.length > 1 || (grid[0]?.length ?? 0) > 1;

export interface PasteCell {
  row: number;
  col: number;
  raw: string;
}

/** Where the copied values land when pasted at (row, col) of a table with `rows` × `cols` cells; blanks change nothing. */
export function placeCopied(grid: string[][], row: number, col: number, rows: number, cols: number): { cells: PasteCell[]; extraRows: number; extraCols: number } {
  const cells: PasteCell[] = [];
  let extraRows = 0;
  let extraCols = 0;
  grid.forEach((line, r) => {
    if (row + r >= rows) {
      if (line.some((v) => !isBlankMark(v))) extraRows++;
      return;
    }
    line.forEach((raw, c) => {
      if (isBlankMark(raw)) return;
      if (col + c >= cols) {
        extraCols = Math.max(extraCols, col + c - cols + 1);
        return;
      }
      cells.push({ row: row + r, col: col + c, raw });
    });
  });
  return { cells, extraRows, extraCols };
}
