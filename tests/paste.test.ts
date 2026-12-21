import { describe, expect, it } from 'vitest';
import { isMultiCell, parseCopied, placeCopied } from '../src/lib/paste';

describe('parseCopied — Excel / Google Sheets', () => {
  it('reads one column', () => {
    expect(parseCopied('8\r\n7\r\n9\r\n')).toEqual([['8'], ['7'], ['9']]);
  });
  it('keeps an empty first cell, so nobody moves up', () => {
    expect(parseCopied('\r\n8\r\n7\r\n')).toEqual([[], ['8'], ['7']]);
  });
  it('reads several columns and leaves out the heading, हजेरी क्रमांक and names', () => {
    const text = 'क्र.\tनाव\tनिरीक्षण\tतोंडी\r\n1\tआरव पाटील\t8\t7\r\n2\tईरा जाधव\tAB\t9\r\n3\tकबीर देशमुख\t6\t\r\n';
    expect(parseCopied(text)).toEqual([
      ['8', '7'],
      ['AB', '9'],
      ['6', ''],
    ]);
  });
  it('a column title above the marks is a heading', () => {
    expect(parseCopied('निरीक्षण (10)\tतोंडी\n8\t7\n6\t5')).toEqual([
      ['8', '7'],
      ['6', '5'],
    ]);
  });
  it('a first student without marks is not taken for a heading', () => {
    expect(parseCopied('ईरा जाधव\t\nआरव पाटील\t8\n')).toEqual([[''], ['8']]);
  });
  it('keeps a wrong value so it can be shown', () => {
    expect(parseCopied('10/10\t8\n7\t6')).toEqual([
      ['10/10', '8'],
      ['7', '6'],
    ]);
  });
});

describe('parseCopied — typed or WhatsApp text', () => {
  it('one line of marks goes down the column', () => {
    expect(parseCopied('8 7 9')).toEqual([['8'], ['7'], ['9']]);
    expect(parseCopied('8, 7, 9')).toEqual([['8'], ['7'], ['9']]);
    expect(parseCopied('8,7,9')).toEqual([['8'], ['7'], ['9']]);
    expect(parseCopied('८ ७ ९')).toEqual([['८'], ['७'], ['९']]);
  });
  it('a single mark stays one value', () => {
    expect(parseCopied('8')).toEqual([['8']]);
    expect(parseCopied('8,5')).toEqual([['8,5']]);
    expect(isMultiCell(parseCopied('8'))).toBe(false);
  });
  it('one student per line, with numbers and names left out', () => {
    expect(parseCopied('1. आरव पाटील - 8\n2. ईरा जाधव गैरहजर\n3) कबीर 7\n4 मीरा ९')).toEqual([['8'], ['गैरहजर'], ['7'], ['९']]);
  });
  it('a heading line is left out', () => {
    expect(parseCopied('निरीक्षण\n8\n7')).toEqual([['8'], ['7']]);
    expect(parseCopied('नाव गुण\nआरव 8\nईरा 7')).toEqual([['8'], ['7']]);
  });
  it('a first name without marks stays a student', () => {
    expect(parseCopied('ईरा\nआरव 8')).toEqual([[], ['8']]);
  });
  it('several marks per line go across', () => {
    expect(parseCopied('8 7\n6 5')).toEqual([
      ['8', '7'],
      ['6', '5'],
    ]);
  });
  it('nothing copied', () => {
    expect(parseCopied('  \n\n')).toEqual([]);
  });
});

describe('placeCopied', () => {
  it('starts at the chosen cell, skips blanks and counts what does not fit', () => {
    const r = placeCopied([['8', '7'], ['', '9'], ['6']], 1, 0, 3, 1);
    expect(r.cells).toEqual([{ row: 1, col: 0, raw: '8' }]);
    expect(r.extraRows).toBe(1);
    expect(r.extraCols).toBe(1);
  });
  it('fills a whole column from the first student', () => {
    const r = placeCopied(parseCopied('8\n7\n9'), 0, 2, 3, 4);
    expect(r.cells.map((c) => [c.row, c.col, c.raw])).toEqual([
      [0, 2, '8'],
      [1, 2, '7'],
      [2, 2, '9'],
    ]);
    expect(r.extraRows + r.extraCols).toBe(0);
  });
});
