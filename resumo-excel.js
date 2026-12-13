const colunasResumo = ['Funcionário', 'Dias de falta', 'Horas de falta', 'Horas extra'];

function resumirFuncionarios(colaboradores, registos) {
  const totais = new Map(colaboradores.map(pessoa => [pessoa.id, {
    nome: pessoa.nome, ativo: pessoa.ativo, dias: new Set(), falta: 0, extra: 0
  }]));

  for (const registo of registos) {
    const total = totais.get(registo.colaborador_id);
    if (!total) continue;
    if (registo.tipo === 'falta' && registo.minutos === null) total.dias.add(registo.data);
    else total[registo.tipo] += registo.minutos;
  }

  return [...totais.values()]
    .filter(pessoa => pessoa.ativo || pessoa.dias.size || pessoa.falta || pessoa.extra)
    .map(pessoa => ({
      nome: pessoa.nome,
      dias: pessoa.dias.size,
      falta: pessoa.falta,
      extra: pessoa.extra
    }));
}

function textoXml(valor) {
  return valor.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function criarExcelResumo(linhas) {
  const planilha = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const relOffice = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relPacote = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const linhaXml = (valores, numero) => '<row r="' + numero + '">' + valores.map((valor, coluna) => {
    const ref = String.fromCharCode(65 + coluna) + numero;
    return typeof valor === 'number'
      ? '<c r="' + ref + '"' + (coluna >= 2 ? ' s="1"' : '') + '><v>' + valor + '</v></c>'
      : '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + textoXml(valor) + '</t></is></c>';
  }).join('') + '</row>';
  const dados = linhas.map((pessoa, indice) =>
    linhaXml([pessoa.nome, pessoa.dias, pessoa.falta / 1440, pessoa.extra / 1440], indice + 2)).join('');
  const ficheiros = {
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="' + relPacote + '"><Relationship Id="rId1" Type="' + relOffice + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<workbook xmlns="' + planilha + '" xmlns:r="' + relOffice +
      '"><sheets><sheet name="Resumo mensal" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + relPacote + '">' +
      '<Relationship Id="rId1" Type="' + relOffice + '/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="' + relOffice + '/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': '<styleSheet xmlns="' + planilha + '">' +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="[h]:mm"/></numFmts>' +
      '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs>' +
      '<cellXfs count="2"><xf xfId="0"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml': '<worksheet xmlns="' + planilha + '">' +
      '<cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="4" width="18" customWidth="1"/></cols>' +
      '<sheetData>' + linhaXml(colunasResumo, 1) + dados + '</sheetData></worksheet>'
  };

  return fflate.zipSync(Object.fromEntries(Object.entries(ficheiros).map(([nome, xml]) =>
    [nome, fflate.strToU8('<?xml version="1.0" encoding="UTF-8"?>' + xml)])));
}
