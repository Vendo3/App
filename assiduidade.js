const periodo = document.querySelector('#periodo-resumo');
const intervaloResumo = document.querySelector('#intervalo-resumo');
let consultaAtual = 0;
const dia = document.querySelector('#dia');
const registo = document.querySelector('#registo');
const estado = document.querySelector('#estado');
const janela = document.querySelector('#janela-registo');
const erroRegisto = document.querySelector('#erro-registo');
const camposDuracao = document.querySelector('#campos-duracao');
const campos = registo.elements;

function atualizarFormulario() {
  const falta = campos.tipo.value === 'falta';
  for (const [id, input] of [['campo-data-fim', campos.data_fim], ['campo-periodo', campos.periodo]]) {
    document.getElementById(id).hidden = !falta;
    input.disabled = !falta;
  }
  document.querySelector('#rotulo-data').textContent = falta ? 'Data de início' : 'Data';
  document.querySelector('#rotulo-duracao').textContent = falta ? 'Duração por dia' : 'Duração';
  camposDuracao.hidden = camposDuracao.disabled = falta && campos.periodo.value === 'inteiro';
}

campos.periodo.addEventListener('change', atualizarFormulario);
campos.data.addEventListener('change', () => {
  campos.data_fim.min = campos.data.value;
  if (campos.data_fim.value < campos.data.value) campos.data_fim.value = campos.data.value;
});

for (const acao of document.querySelectorAll('[data-tipo]')) {
  acao.addEventListener('click', () => {
    registo.reset();
    registo.elements.tipo.value = acao.dataset.tipo;
    campos.data.value = dia.value || hoje;
    campos.data_fim.min = campos.data_fim.value = campos.data.value;
    atualizarFormulario();
    erroRegisto.textContent = '';
    document.querySelector('#titulo-registo').textContent = acao.textContent.trim().replace(/^\+\s*/, '');
    janela.showModal();
  });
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
  const porFuncionario = new Map();
  for (const linha of registos) {
    if (linha.tipo === tipo && linha.data === dia.value) {
      const total = porFuncionario.get(linha.colaborador_id) || { nome: linha.nome, minutos: 0, inteiro: false };
      total.minutos += linha.minutos ?? 0;
      total.inteiro ||= linha.minutos === null;
      porFuncionario.set(linha.colaborador_id, total);
    }
  }
  lista.replaceChildren();
  for (const pessoa of porFuncionario.values()) {
    const item = document.createElement('li');
    item.textContent = pessoa.nome + ' · ' + (pessoa.inteiro ? 'Dia inteiro' : duracao(pessoa.minutos));
    lista.append(item);
  }
  if (!porFuncionario.size) {
    const item = document.createElement('li');
    item.textContent = mensagemVazia;
    lista.append(item);
  }
}

const janelaEliminar = document.querySelector('#janela-eliminar');
const formEliminar = document.querySelector('#form-eliminar');
const cancelarEliminar = document.querySelector('#cancelar-eliminar');
const erroEliminar = document.querySelector('#erro-eliminar');
let funcionarioAEliminar;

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
      body: JSON.stringify({ tipo: 'eliminar_funcionario', colaborador_id: funcionarioAEliminar.id, confirmar: true })
    });
    janelaEliminar.close();
    estado.textContent = 'Funcionário eliminado.';
    await listar();
    document.querySelector('.gestao-funcionarios summary').focus();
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
    eliminar.addEventListener('click', () => {
      funcionarioAEliminar = funcionario;
      document.querySelector('#nome-eliminar').textContent = funcionario.nome;
      erroEliminar.textContent = '';
      janelaEliminar.showModal();
    });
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

async function listar() {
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
  colaborador_id: Number(dados.colaborador_id),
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

periodo.addEventListener('change', atualizarLista);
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
