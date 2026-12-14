const periodo = document.querySelector('#periodo-resumo');
const intervaloResumo = document.querySelector('#intervalo-resumo');
let consultaAtual = 0;
const dia = document.querySelector('#dia');
const diaRelatorio = document.querySelector('#dia-relatorio');
const registo = document.querySelector('#registo');
const estado = document.querySelector('#estado');
const janela = document.querySelector('#janela-registo');
const erroRegisto = document.querySelector('#erro-registo');
const camposDuracao = document.querySelector('#campos-duracao');
const campos = registo.elements;
let registoEmEdicao;

function atualizarFormulario() {
  const falta = campos.tipo.value === 'falta';
  const camposFalta = [['campo-data-fim', campos.data_fim, falta && !registoEmEdicao], ['campo-periodo', campos.periodo, falta]];
  for (const [id, input, visivel] of camposFalta) {
    document.getElementById(id).hidden = !visivel;
    input.disabled = !visivel;
  }
  document.querySelector('#rotulo-data').textContent = falta && !registoEmEdicao ? 'Data de início' : 'Data';
  document.querySelector('#rotulo-duracao').textContent = falta && !registoEmEdicao ? 'Duração por dia' : 'Duração';
  camposDuracao.hidden = camposDuracao.disabled = falta && campos.periodo.value === 'inteiro';
}

campos.periodo.addEventListener('change', atualizarFormulario);
campos.data.addEventListener('change', () => {
  campos.data_fim.min = campos.data.value;
  if (campos.data_fim.value < campos.data.value) campos.data_fim.value = campos.data.value;
});

function abrirRegisto(tipo, titulo, linha) {
  registoEmEdicao = linha;
  registo.reset();
  campos.tipo.value = tipo;
  campos.data.value = linha?.data || dia.value || hoje;
  campos.data_fim.min = campos.data_fim.value = campos.data.value;
  const funcionario = document.querySelector('#funcionario-registo');
  funcionario.hidden = !linha;
  funcionario.textContent = linha?.nome ?? '';
  document.querySelector('#campo-funcionario').hidden = Boolean(linha);
  campos.colaborador_id.disabled = Boolean(linha);
  if (linha) {
    campos.periodo.value = linha.minutos === null ? 'inteiro' : 'parcial';
    campos.horas.value = Math.floor((linha.minutos ?? 0) / 60);
    campos.minutos.value = (linha.minutos ?? 0) % 60;
  }
  atualizarFormulario();
  erroRegisto.textContent = '';
  document.querySelector('#titulo-registo').textContent = titulo;
  janela.showModal();
}

for (const acao of document.querySelectorAll('[data-tipo]')) {
  acao.addEventListener('click', () => abrirRegisto(acao.dataset.tipo, acao.textContent.trim().replace(/^\+\s*/, '')));
}
document.querySelector('#cancelar-registo').addEventListener('click', () => janela.close());
let authorization;
const portugal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' });
const hoje = portugal.format(new Date());
dia.value = hoje;
registo.elements.data.value = hoje;

async function pedido(url, opcoes) {
  const headers = { ...opcoes?.headers, Authorization: authorization };
  const resposta = await fetch(url, { ...opcoes, headers });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Pedido sem sucesso.');
  return dados;
}

function duracao(minutos) {
  return Math.floor(minutos / 60) + ' h ' + minutos % 60 + ' min';
}

function mostrarDia(lista, registos, tipo, mensagemVazia) {
  const diarios = registos.filter(linha => linha.tipo === tipo && linha.data === dia.value);
  lista.replaceChildren();
  for (const linha of diarios) {
    const item = document.createElement('li');
    const detalhe = document.createElement('details');
    detalhe.className = 'registo-diario';
    const descricao = document.createElement('summary');
    const titulo = tipo === 'falta' ? 'falta' : 'horas extra';
    const tempo = linha.minutos === null ? 'Dia inteiro' : duracao(linha.minutos);
    descricao.textContent = linha.nome + ' · ' + tempo;

    const acoes = document.createElement('div');
    acoes.className = 'acoes-registo';
    const editar = document.createElement('button');
    editar.type = 'button';
    editar.className = 'secundario';
    editar.textContent = 'Editar';
    editar.setAttribute('aria-label', 'Editar ' + titulo + ' de ' + linha.nome + ', ' + tempo);
    editar.addEventListener('click', () => abrirRegisto(tipo, 'Editar ' + titulo, linha));

    const apagar = document.createElement('button');
    apagar.type = 'button';
    apagar.className = 'perigo';
    apagar.textContent = 'Apagar';
    apagar.setAttribute('aria-label', 'Apagar ' + titulo + ' de ' + linha.nome + ', ' + tempo);
    apagar.addEventListener('click', () => abrirEliminacao(
      'Apagar registo',
      'Vais apagar este registo de ' + titulo + ' de ' + linha.nome + ' (' + tempo + '). Esta ação é permanente.',
      'Apagar registo',
      { tipo, acao: 'apagar', registo_id: linha.id },
      'Registo apagado.'
    ));

    acoes.append(editar, apagar);
    detalhe.append(descricao, acoes);
    item.append(detalhe);
    lista.append(item);
  }
  if (!diarios.length) {
    const item = document.createElement('li');
    item.textContent = mensagemVazia;
    lista.append(item);
  }
}
const janelaEliminar = document.querySelector('#janela-eliminar');
const formEliminar = document.querySelector('#form-eliminar');
const cancelarEliminar = document.querySelector('#cancelar-eliminar');
const erroEliminar = document.querySelector('#erro-eliminar');
let eliminacao;

function abrirEliminacao(titulo, aviso, botao, dados, sucesso, devolverFoco) {
  eliminacao = { dados, sucesso, devolverFoco };
  document.querySelector('#titulo-eliminar').textContent = titulo;
  document.querySelector('#aviso-eliminar').textContent = aviso;
  document.querySelector('#confirmar-eliminar').textContent = botao;
  erroEliminar.textContent = '';
  janelaEliminar.showModal();
}

cancelarEliminar.addEventListener('click', () => janelaEliminar.close());
janelaEliminar.addEventListener('cancel', evento => {
  if (cancelarEliminar.disabled) evento.preventDefault();
});
formEliminar.addEventListener('submit', async evento => {
  evento.preventDefault();
  const botao = formEliminar.querySelector('[type=submit]');
  cancelarEliminar.disabled = botao.disabled = true;
  erroEliminar.textContent = '';
  try {
    await pedido('/api/assiduidade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Assiduidade': '1' },
      body: JSON.stringify({ ...eliminacao.dados, confirmar: true })
    });
    janelaEliminar.close();
    estado.textContent = eliminacao.sucesso;
    await listar();
    document.querySelector(eliminacao.devolverFoco ?? '#dia').focus();
  } catch (erro) {
    (janelaEliminar.open ? erroEliminar : estado).textContent = erro.message;
  } finally {
    cancelarEliminar.disabled = botao.disabled = false;
  }
});

function mostrarFuncionarios(funcionarios) {
  const lista = document.querySelector('#lista-funcionarios');
  lista.replaceChildren();
  for (const funcionario of funcionarios) {
    const item = document.createElement('li');
    const nome = document.createElement('span');
    const botao = document.createElement('button');
    nome.textContent = funcionario.nome + (funcionario.ativo ? '' : ' (Inativo)');
    botao.type = 'button';
    botao.className = 'secundario';
    botao.textContent = funcionario.ativo ? 'Desativar' : 'Reativar';
    botao.setAttribute('aria-label', botao.textContent + ' ' + funcionario.nome);
    botao.addEventListener('click', async () => {
      botao.disabled = true;
      try {
        await pedido('/api/assiduidade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Assiduidade': '1' },
          body: JSON.stringify({ tipo: 'estado_funcionario', colaborador_id: funcionario.id, ativo: !funcionario.ativo })
        });
        await listar();
        estado.textContent = funcionario.ativo ? 'Funcionário desativado.' : 'Funcionário reativado.';
      } catch (erro) {
        estado.textContent = erro.message;
      } finally {
        botao.disabled = false;
      }
    });
    const acoes = document.createElement('div');
    acoes.className = 'acoes-funcionario';
    const eliminar = document.createElement('button');
    eliminar.type = 'button';
    eliminar.className = 'perigo';
    eliminar.textContent = 'Eliminar';
    eliminar.setAttribute('aria-label', 'Eliminar ' + funcionario.nome);
    eliminar.addEventListener('click', () => abrirEliminacao(
      'Eliminar funcionário',
      'Vais eliminar ' + funcionario.nome + ' e todos os seus registos de faltas e horas extra. Esta ação é permanente.',
      'Eliminar definitivamente',
      { tipo: 'eliminar_funcionario', colaborador_id: funcionario.id },
      'Funcionário eliminado.',
      '.gestao-funcionarios summary'
    ));
    acoes.append(botao, eliminar);
    item.append(nome, acoes);
    lista.append(item);
  }
  if (!funcionarios.length) {
    const item = document.createElement('li');
    item.textContent = 'Ainda não há funcionários.';
    lista.append(item);
  }
}

const mesFuncionarios = document.querySelector('#mes-funcionarios');
const exportarExcel = document.querySelector('#exportar-excel');
const estadoMensal = document.querySelector('#estado-mensal');
const tabelaMensal = document.querySelector('#linhas-mensais');
let resumoMensal;
let consultaMensal = 0;
mesFuncionarios.value = hoje.slice(0, 7);

async function atualizarResumoMensal() {
  const consulta = ++consultaMensal;
  const mes = mesFuncionarios.value;
  exportarExcel.disabled = true;
  resumoMensal = undefined;
  tabelaMensal.replaceChildren();
  if (!mes) {
    estadoMensal.textContent = 'Escolhe o mês a consultar.';
    return;
  }
  estadoMensal.textContent = 'A carregar o resumo mensal…';
  try {
    const { colaboradores, registos } = await pedido('/api/assiduidade?mes=' + encodeURIComponent(mes));
    if (consulta !== consultaMensal) return;
    const linhas = resumirFuncionarios(colaboradores, registos);
    resumoMensal = { mes, linhas };
    for (const pessoa of linhas) {
      const row = tabelaMensal.insertRow();
      for (const valor of [pessoa.nome, pessoa.dias, duracao(pessoa.falta), duracao(pessoa.extra)]) {
        row.insertCell().textContent = valor;
      }
    }
    estadoMensal.textContent = linhas.length ? '' : 'Sem funcionários para mostrar neste mês.';
    exportarExcel.disabled = !linhas.length;
  } catch (erro) {
    if (consulta === consultaMensal) estadoMensal.textContent = erro.message;
  }
}

mesFuncionarios.addEventListener('change', atualizarResumoMensal);
exportarExcel.addEventListener('click', () => {
  if (!resumoMensal) return;
  try {
    const ficheiro = new Blob([criarExcelResumo(resumoMensal.linhas)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(ficheiro);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assiduidade-' + resumoMensal.mes + '.xlsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    estadoMensal.textContent = 'Não foi possível gerar o ficheiro Excel.';
  }
});

async function listar() {
  diaRelatorio.value = dia.value;
  const consulta = ++consultaAtual;
  const parametros = new URLSearchParams({ periodo: periodo.value, dia: dia.value });
  const { colaboradores, registos, intervalo } = await pedido('/api/assiduidade?' + parametros);
  if (consulta !== consultaAtual) return;
  const formatarData = data => data.split('-').reverse().join('/');
  intervaloResumo.textContent = intervalo.inicio === intervalo.fim
    ? formatarData(intervalo.inicio)
    : formatarData(intervalo.inicio) + ' a ' + formatarData(intervalo.fim);
  mostrarDia(document.querySelector('#faltas-dia'), registos, 'falta', 'Sem faltas registadas.');
  mostrarDia(document.querySelector('#extras-dia'), registos, 'extra', 'Sem horas extra registadas.');
  mostrarFuncionarios(colaboradores);
  const ativos = colaboradores.filter(pessoa => pessoa.ativo);
  const seletor = document.querySelector('#colaboradores');
  const anterior = seletor.value;
  seletor.replaceChildren(new Option('Selecionar', ''), ...ativos.map(pessoa => new Option(pessoa.nome, pessoa.id)));
  if (ativos.some(pessoa => String(pessoa.id) === anterior)) seletor.value = anterior;

  const tabela = document.querySelector('#registos');
  tabela.replaceChildren();
  const totais = { falta: 0, extra: 0 };
  let diasInteiros = 0;
  for (const linha of registos) {
    if (linha.minutos === null) diasInteiros++;
    else totais[linha.tipo] += linha.minutos;
    const tr = tabela.insertRow();
    for (const valor of [formatarData(linha.data), linha.nome,
      linha.tipo === 'falta' ? 'Falta' : 'Horas extra', linha.minutos === null ? 'Dia inteiro' : duracao(linha.minutos)]) {
      tr.insertCell().textContent = valor;
    }
  }
  if (!registos.length) {
    const celula = tabela.insertRow().insertCell();
    celula.colSpan = 4;
    celula.textContent = 'Ainda não há registos neste período.';
  }
  const dias = diasInteiros + (diasInteiros === 1 ? ' dia inteiro' : ' dias inteiros');
  document.querySelector('#total-faltas').textContent =
    diasInteiros ? dias + (totais.falta ? ' + ' + duracao(totais.falta) : '') : duracao(totais.falta);
  document.querySelector('#total-extra').textContent = duracao(totais.extra);
}

async function guardar(evento, preparar) {
  evento.preventDefault();
  const form = evento.currentTarget;
  const botao = form.querySelector('button[type=submit]');
  botao.disabled = true;
  try {
    const dados = preparar(Object.fromEntries(new FormData(form)));
    await pedido('/api/assiduidade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Assiduidade': '1' },
      body: JSON.stringify(dados)
    });
    if (dados.data) {
      dia.value = dados.data;
      janela.close();
    } else {
      form.reset();
    }
    estado.textContent = 'Guardado.';
    await listar();
  } catch (erro) {
    if (form === registo && janela.open) erroRegisto.textContent = erro.message;
    else estado.textContent = erro.message;
  } finally {
    botao.disabled = false;
  }
}

registo.addEventListener('submit', evento => guardar(evento, dados => ({
  tipo: dados.tipo,
  ...(registoEmEdicao && { acao: 'editar', registo_id: registoEmEdicao.id }),
  colaborador_id: registoEmEdicao ? undefined : Number(dados.colaborador_id),
  data: dados.data,
  data_fim: dados.data_fim,
  minutos: dados.periodo === 'inteiro' ? null : Number(dados.horas) * 60 + Number(dados.minutos)
})));
document.querySelector('#colaborador').addEventListener('submit', evento => guardar(evento, dados => ({
  ...dados, tipo: 'colaborador'
})));
function atualizarLista() {
  listar().catch(erro => { estado.textContent = erro.message; });
}

function mudarData(campo, passo) {
  if (campo.disabled) return;
  const mensal = campo.type === 'month';
  const data = new Date(campo.valueAsDate ?? portugal.format(new Date()));
  if (mensal) {
    data.setUTCDate(1);
    data.setUTCMonth(data.getUTCMonth() + passo);
  } else {
    data.setUTCDate(data.getUTCDate() + passo);
  }
  if (data.getUTCFullYear() < 1000 || data.getUTCFullYear() > 9999) return;
  const valor = data.toISOString().slice(0, mensal ? 7 : 10);
  if ((campo.min && valor < campo.min) || (campo.max && valor > campo.max)) return;
  campo.valueAsDate = data;
  campo.dispatchEvent(new Event('change'));
}

for (const seta of document.querySelectorAll('[data-passo-data]')) {
  const campo = document.getElementById(seta.getAttribute('aria-controls'));
  seta.addEventListener('click', () => mudarData(campo, Number(seta.dataset.passoData)));
}
dia.addEventListener('change', () => {
  if (!dia.value) dia.value = hoje;
  registo.elements.data.value = dia.value;
  atualizarLista();
});

document.querySelector('#ver-hoje').addEventListener('click', () => {
  dia.value = portugal.format(new Date());
  periodo.value = 'diario';
  atualizarLista();
});

diaRelatorio.addEventListener('change', () => {
  if (diaRelatorio.value) dia.value = diaRelatorio.value;
  atualizarLista();
});

periodo.addEventListener('change', atualizarLista);
const menuInicial = document.querySelector('#menu-inicial');
const voltarMenu = document.querySelector('#voltar-menu');
let areaAberta;

const mesFecho = document.querySelector('#mes-fecho');
const estadoFecho = document.querySelector('#estado-fecho');
const linhasFecho = document.querySelector('#linhas-fecho');
const relatorioDoFecho = document.querySelector('#relatorio-do-fecho');
let consultaFecho = 0;
mesFecho.value = hoje.slice(0, 7);

async function atualizarFecho() {
  const consulta = ++consultaFecho;
  const mes = mesFecho.value;
  relatorioDoFecho.disabled = true;
  linhasFecho.replaceChildren();
  estadoFecho.textContent = mes ? 'A carregar os registos…' : 'Escolhe o mês a fechar.';
  if (!mes) return;
  try {
    const { registos } = await pedido('/api/assiduidade?mes=' + encodeURIComponent(mes));
    if (consulta !== consultaFecho) return;
    const pendentes = registos.filter(linha => !linha.revisto);
    const faltas = pendentes.filter(linha => linha.tipo === 'falta').length;
    const extras = pendentes.length - faltas;
    estadoFecho.textContent = !registos.length ? 'Sem registos para rever neste mês.' : pendentes.length
      ? 'Faltas por rever: ' + faltas + ' · Horas extra por aprovar: ' + extras
      : 'Todos os registos do mês foram revistos ou aprovados.';
    for (const linha of [...pendentes, ...registos.filter(registo => registo.revisto)]) {
      const row = linhasFecho.insertRow();
      const falta = linha.tipo === 'falta';
      for (const valor of [linha.data.split('-').reverse().join('/'), linha.nome,
        falta ? 'Falta' : 'Horas extra', linha.minutos === null ? 'Dia inteiro' : duracao(linha.minutos)]) {
        row.insertCell().textContent = valor;
      }
      const acoes = row.insertCell();
      const estadoRegisto = document.createElement('span');
      estadoRegisto.textContent = linha.revisto ? (falta ? 'Revista' : 'Aprovadas') : 'Pendente';
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'secundario';
      botao.textContent = linha.revisto ? 'Reabrir revisão' : (falta ? 'Marcar como revista' : 'Aprovar');
      botao.addEventListener('click', async () => {
        botao.disabled = true;
        try {
          await pedido('/api/assiduidade', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Assiduidade': '1' },
            body: JSON.stringify({ acao: 'rever', tipo: linha.tipo, registo_id: linha.id,
              data: linha.data, minutos: linha.minutos, revisto: !linha.revisto })
          });
          await atualizarFecho();
        } catch (erro) {
          if (consulta === consultaFecho) estadoFecho.textContent = erro.message;
        } finally {
          botao.disabled = false;
        }
      });
      acoes.append(estadoRegisto, botao);
    }
    relatorioDoFecho.disabled = false;
  } catch (erro) {
    if (consulta === consultaFecho) estadoFecho.textContent = erro.message;
  }
}

const dataSumario = document.querySelector('#data-sumario');
const formSumario = document.querySelector('#form-sumario');
const estadoSumario = document.querySelector('#estado-sumario');
const guardarSumario = formSumario.querySelector('[type=submit]');
const notasSumario = [formSumario.elements.planeado, formSumario.elements.realizado];
let sumarioCarregado;
let consultaSumario = 0;
dataSumario.value = hoje;

function notasAlteradas() {
  return sumarioCarregado && notasSumario.some(campo => campo.value !== sumarioCarregado[campo.name]);
}

async function carregarSumario() {
  const consulta = ++consultaSumario;
  const data = dataSumario.value;
  sumarioCarregado = undefined;
  guardarSumario.disabled = true;
  for (const campo of notasSumario) {
    campo.disabled = true;
    campo.value = '';
  }
  estadoSumario.textContent = 'A carregar o sumário…';
  try {
    const dados = await pedido('/api/assiduidade?vista=sumario_diario&dia=' + encodeURIComponent(data));
    if (consulta !== consultaSumario) return;
    sumarioCarregado = { ...dados, data };
    for (const campo of notasSumario) {
      campo.value = dados[campo.name];
      campo.disabled = false;
    }
    guardarSumario.disabled = false;
    estadoSumario.textContent = '';
  } catch (erro) {
    if (consulta === consultaSumario) estadoSumario.textContent = erro.message;
  }
}

dataSumario.addEventListener('change', () => {
  if (!dataSumario.value || (notasAlteradas() && !window.confirm('Há alterações por guardar. Queres mudar de dia e descartá-las?'))) {
    dataSumario.value = sumarioCarregado?.data ?? hoje;
    return;
  }
  void carregarSumario();
});

formSumario.addEventListener('submit', async evento => {
  evento.preventDefault();
  if (!sumarioCarregado || guardarSumario.disabled) return;
  const notas = Object.fromEntries(new FormData(formSumario));
  const { data, versao } = sumarioCarregado;
  guardarSumario.disabled = dataSumario.disabled = true;
  for (const campo of notasSumario) campo.disabled = true;
  estadoSumario.textContent = 'A guardar…';
  try {
    const resultado = await pedido('/api/assiduidade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Assiduidade': '1' },
      body: JSON.stringify({ tipo: 'sumario_diario', data, versao, ...notas })
    });
    sumarioCarregado = { ...notas, data, versao: resultado.versao };
    estadoSumario.textContent = 'Sumário guardado.';
  } catch (erro) {
    estadoSumario.textContent = erro.message;
  } finally {
    guardarSumario.disabled = dataSumario.disabled = false;
    for (const campo of notasSumario) campo.disabled = false;
  }
});

function abrirArea(id) {
  if (areaAberta) areaAberta.hidden = true;
  areaAberta = document.getElementById(id);
  menuInicial.hidden = true;
  areaAberta.hidden = false;
  voltarMenu.hidden = false;
  areaAberta.querySelector('h1').focus();
  if (id === 'area-relatorios') {
    void atualizarResumoMensal();
    atualizarLista();
  }
  if (id === 'area-fecho') void atualizarFecho();
  if (id === 'area-sumario' && !notasAlteradas() && !dataSumario.disabled) void carregarSumario();
}

for (const modulo of menuInicial.querySelectorAll('[data-area]')) {
  modulo.addEventListener('click', () => abrirArea(modulo.dataset.area));
}

mesFecho.addEventListener('change', atualizarFecho);
relatorioDoFecho.addEventListener('click', () => {
  mesFuncionarios.value = mesFecho.value;
  abrirArea('area-relatorios');
  document.querySelector('#titulo-mensal-funcionarios').scrollIntoView({ block: 'start' });
});
voltarMenu.addEventListener('click', () => {
  areaAberta.hidden = true;
  areaAberta = undefined;
  voltarMenu.hidden = true;
  menuInicial.hidden = false;
  menuInicial.querySelector('h1').focus();
});

document.querySelector('#login').addEventListener('submit', async evento => {
  evento.preventDefault();
  const form = evento.currentTarget;
  const botao = form.querySelector('button[type=submit]');
  botao.disabled = true;
  try {
    const bytes = new TextEncoder().encode('gestor:' + form.elements.password.value);
    authorization = 'Basic ' + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
    await listar();
    form.reset();
    document.querySelector('#acesso').hidden = true;
    document.querySelector('.acoes').after(estado);
    document.querySelector('#painel').hidden = false;
    menuInicial.querySelector('h1').focus();
    estado.textContent = '';
  } catch (erro) {
    authorization = undefined;
    estado.textContent = erro.message;
  } finally {
    botao.disabled = false;
  }
});

const botaoInstalar = document.querySelector('#instalar-app');
const ajudaInstalacao = document.querySelector('#ajuda-instalacao');
const modoApp = window.matchMedia('(display-mode: standalone)');
let pedidoInstalacao;
botaoInstalar.hidden = modoApp.matches || navigator.standalone === true;

window.addEventListener('beforeinstallprompt', evento => {
  evento.preventDefault();
  pedidoInstalacao = evento;
});

window.addEventListener('appinstalled', () => {
  pedidoInstalacao = undefined;
  botaoInstalar.hidden = true;
});

botaoInstalar.addEventListener('click', async () => {
  if (!pedidoInstalacao) {
    ajudaInstalacao.showModal();
    return;
  }
  const prompt = pedidoInstalacao;
  pedidoInstalacao = undefined;
  botaoInstalar.disabled = true;
  try {
    const escolha = await prompt.prompt();
    if (escolha.outcome === 'accepted') botaoInstalar.hidden = true;
  } catch {
    ajudaInstalacao.showModal();
  } finally {
    botaoInstalar.disabled = false;
  }
});
