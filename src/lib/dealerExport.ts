import { strToU8, zipSync } from "fflate";

type ExportDealer = { name: string; email: string; enabled: boolean };
const headers = ["Название дилера", "Электронная почта", "Статус доступа"];
const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";

// Keep even formula-like names as literal inline strings. Escape Excel's own _xNNNN_ syntax too.
function escapeText(text: string) {
  return text
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/_(?=x[0-9a-f]{4}_)/gi, "_x005F_")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function row(values: string[], number: number) {
  const cells = values.map((value, i) => {
    const address = "ABC"[i] + number;
    return `<c r="${address}" s="${number === 1 ? 1 : 0}" t="inlineStr"><is><t xml:space="preserve">${escapeText(value)}</t></is></c>`;
  });
  return `<row r="${number}"${number === 1 ? ' ht="26" customHeight="1"' : ""}>${cells.join("")}</row>`;
}

export function dealerWorkbook(dealers: readonly ExportDealer[]) {
  const rows = dealers.map(({ name, email, enabled }, i) =>
    row([name, email, enabled ? "Доступ открыт" : "Доступ закрыт"], i + 2),
  );
  const range = `A1:C${rows.length + 1}`;
  return zipSync({
    "[Content_Types].xml":
      strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
    </Types>`),
    "_rels/.rels": strToU8(`<Relationships xmlns="${packageRelationships}">
      <Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/>
    </Relationships>`),
    "xl/workbook.xml": strToU8(`<workbook xmlns="${spreadsheet}" xmlns:r="${relationships}">
      <sheets><sheet name="Дилеры" sheetId="1" r:id="rId1"/></sheets>
    </workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<Relationships xmlns="${packageRelationships}">
      <Relationship Id="rId1" Type="${relationships}/worksheet" Target="worksheets/sheet1.xml"/>
      <Relationship Id="rId2" Type="${relationships}/styles" Target="styles.xml"/>
    </Relationships>`),
    "xl/styles.xml": strToU8(`<styleSheet xmlns="${spreadsheet}">
      <fonts count="2">
        <font><sz val="11"/><name val="Calibri"/></font>
        <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
      </fonts>
      <fills count="3">
        <fill><patternFill patternType="none"/></fill>
        <fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF30333A"/><bgColor indexed="64"/></patternFill></fill>
      </fills>
      <borders count="1"><border/></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="2">
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
      </cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    </styleSheet>`),
    "xl/worksheets/sheet1.xml": strToU8(`<worksheet xmlns="${spreadsheet}">
      <dimension ref="${range}"/>
      <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
      <sheetFormatPr defaultRowHeight="19"/>
      <cols>
        <col min="1" max="1" width="40" customWidth="1"/>
        <col min="2" max="2" width="44" customWidth="1"/>
        <col min="3" max="3" width="24" customWidth="1"/>
      </cols>
      <sheetData>${row(headers, 1)}${rows.join("")}</sheetData>
      <autoFilter ref="${range}"/>
    </worksheet>`),
  });
}

export function downloadDealers(dealers: readonly ExportDealer[]) {
  const file = new Blob([dealerWorkbook(dealers)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `Brand-Alum-dealers-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
  }
}
