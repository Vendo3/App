const { createHash, timingSafeEqual } = require('node:crypto');
const { neon } = require('@neondatabase/serverless');
const digest = value => createHash('sha256').update(value).digest();

function dataValida(data) {
  return typeof data === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(data) &&
    Number.isFinite(Date.parse(data)) && new Date(data).toISOString().slice(0, 10) === data;
}

function intervaloResumo(query) {
  const periodo = query.periodo ?? 'mensal';
  const data = query.dia ?? (typeof query.mes === 'string' ? query.mes + '-01' : undefined);
  if (!dataValida(data) || !['diario', 'semanal', 'mensal', 'anual'].includes(periodo)) return null;

  if (periodo === 'diario') return { inicio: data, fim: data };

  const inicio = new Date(data);
  if (periodo === 'semanal') inicio.setUTCDate(inicio.getUTCDate() - (inicio.getUTCDay() + 6) % 7);
  else if (periodo === 'mensal') inicio.setUTCDate(1);
  else inicio.setUTCMonth(0, 1);

  const fim = new Date(inicio);
  if (periodo === 'semanal') fim.setUTCDate(fim.getUTCDate() + 6);
  else if (periodo === 'mensal') fim.setUTCMonth(fim.getUTCMonth() + 1, 0);
  else fim.setUTCMonth(11, 31);
  return {
    inicio: inicio.toISOString().slice(0, 10),
    fim: fim.toISOString().split('T')[0].replace(/^\+0/, '')
  };
}

module.exports = async function handler(req, res, env = process.env) {
  res.setHeader('Cache-Control', 'no-store');
  const password = env.APP_PASSWORD;
  if (!password || !env.DATABASE_URL) {
    return res.status(503).json({ erro: 'Falta configurar o acesso à aplicação.' });
  }
  const expected = 'Basic ' + Buffer.from('gestor:' + password).toString('base64');
  if (!timingSafeEqual(digest(req.headers.authorization || ''), digest(expected))) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Assiduidade"');
    return res.status(401).json({ erro: 'Acesso reservado ao gestor.' });
  }

  const sql = neon(env.DATABASE_URL);
  try {
    if (req.method === 'GET') {
      if (req.query.vista === 'sumario_diario') {
        const data = req.query.dia;
        if (!dataValida(data)) return res.status(400).json({ erro: 'Escolhe uma data válida.' });
        const [sumario] = await sql`SELECT planeado, realizado, versao FROM public.sumarios_diarios WHERE data = ${data}`;
        return res.status(200).json(sumario ?? { planeado: '', realizado: '', versao: 0 });
      }

      const intervalo = intervaloResumo(req.query);
      if (!intervalo) return res.status(400).json({ erro: 'Indica uma data e um período válidos.' });
      const [colaboradores, registos] = await sql.transaction([
        sql`SELECT id, nome, ativo FROM public.colaboradores ORDER BY nome, id`,
        sql`SELECT r.id, r.tipo, r.data::text, r.minutos, r.colaborador_id, r.revisto, c.nome
            FROM (
              SELECT id, 'falta' AS tipo, data, minutos, colaborador_id, revisto FROM public.faltas
              UNION ALL
              SELECT id, 'extra', data, minutos, colaborador_id, revisto FROM public.horas_extra
            ) r JOIN public.colaboradores c ON c.id = r.colaborador_id
            WHERE r.data BETWEEN ${intervalo.inicio}::date AND ${intervalo.fim}::date
            ORDER BY r.data DESC, r.tipo, r.id DESC`
      ]);
      return res.status(200).json({ colaboradores, registos, intervalo });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ erro: 'Método inválido.' });
    }
    if (req.headers['x-assiduidade'] !== '1' ||
        req.headers['content-type']?.split(';')[0] !== 'application/json') {
      return res.status(415).json({ erro: 'Pedido inválido.' });
    }
    const { tipo, nome, colaborador_id, data, data_fim = data, minutos, ativo, acao, registo_id, revisto } = req.body || {};
    if (tipo === 'sumario_diario') {
      const { planeado, realizado, versao } = req.body;
      if (!dataValida(data) || !Number.isInteger(versao) || versao < 0 || versao >= 2147483647 ||
          [planeado, realizado].some(valor => typeof valor !== 'string' || valor.length > 1000 || valor.includes('\u0000'))) {
        return res.status(400).json({ erro: 'Verifica a data e o limite de 1000 caracteres por campo.' });
      }
      const [sumario] = await sql`INSERT INTO public.sumarios_diarios (data, planeado, realizado)
        VALUES (${data}, ${planeado}, ${realizado})
        ON CONFLICT (data) DO UPDATE SET planeado = EXCLUDED.planeado, realizado = EXCLUDED.realizado,
          versao = sumarios_diarios.versao + 1
        WHERE sumarios_diarios.versao = ${versao}
        RETURNING versao`;
      if (!sumario) return res.status(409).json({ erro: 'O sumário mudou noutro dispositivo. Copia as notas que escreveste e volta a abrir este dia.' });
      return res.status(200).json(sumario);
    }

    if (tipo === 'colaborador') {
      if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 120) {
        return res.status(400).json({ erro: 'Indica um nome até 120 caracteres.' });
      }
      await sql`INSERT INTO public.colaboradores (nome) VALUES (${nome.trim()})`;
      return res.status(201).json({ ok: true });
    }
    const idValido = Number.isInteger(colaborador_id) && colaborador_id >= 1 && colaborador_id <= 2147483647;
    if (tipo === 'estado_funcionario') {
      if (!idValido || typeof ativo !== 'boolean') {
        return res.status(400).json({ erro: 'Seleciona um funcionário e um estado válido.' });
      }
      const alterados = await sql`UPDATE public.colaboradores SET ativo = ${ativo}
        WHERE id = ${colaborador_id} RETURNING id`;
      if (!alterados.length) return res.status(404).json({ erro: 'O funcionário não existe.' });
      return res.status(200).json({ ok: true });
    }

    if (tipo === 'eliminar_funcionario') {
      if (!idValido || req.body.confirmar !== true) {
        return res.status(400).json({ erro: 'Confirma a eliminação do funcionário.' });
      }
      const [, , , eliminados] = await sql.transaction([
        sql`SELECT id FROM public.colaboradores WHERE id = ${colaborador_id} FOR UPDATE`,
        sql`DELETE FROM public.faltas WHERE colaborador_id = ${colaborador_id}`,
        sql`DELETE FROM public.horas_extra WHERE colaborador_id = ${colaborador_id}`,
        sql`DELETE FROM public.colaboradores WHERE id = ${colaborador_id} RETURNING id`
      ]);
      if (!eliminados.length) return res.status(404).json({ erro: 'O funcionário não existe.' });
      return res.status(200).json({ ok: true });
    }

    const falta = tipo === 'falta';
    const diaInteiro = falta && minutos === null;
    const duracaoValida = diaInteiro || (Number.isInteger(minutos) && minutos >= 1 && minutos <= 1440);
    if (acao === 'rever') {
      if ((!falta && tipo !== 'extra') || !Number.isInteger(registo_id) || registo_id < 1 ||
          registo_id > 2147483647 || !dataValida(data) || !duracaoValida || typeof revisto !== 'boolean') {
        return res.status(400).json({ erro: 'Seleciona um registo válido.' });
      }
      const alterados = falta
        ? await sql`UPDATE public.faltas SET revisto = ${revisto}
            WHERE id = ${registo_id} AND data = ${data}::date AND minutos IS NOT DISTINCT FROM ${minutos}::integer RETURNING id`
        : await sql`UPDATE public.horas_extra SET revisto = ${revisto}
            WHERE id = ${registo_id} AND data = ${data}::date AND minutos = ${minutos}::integer RETURNING id`;
      if (!alterados.length) return res.status(409).json({ erro: 'O registo mudou. Atualiza o fecho e volta a verificar.' });
      return res.status(200).json({ ok: true });
    }

    if (acao === 'editar' || acao === 'apagar') {
      if ((!falta && tipo !== 'extra') || !Number.isInteger(registo_id) || registo_id < 1 || registo_id > 2147483647) {
        return res.status(400).json({ erro: 'Seleciona um registo válido.' });
      }
      let alterados;
      if (acao === 'apagar') {
        if (req.body.confirmar !== true) return res.status(400).json({ erro: 'Confirma que queres apagar o registo.' });
        alterados = falta
          ? await sql`DELETE FROM public.faltas WHERE id = ${registo_id} RETURNING id`
          : await sql`DELETE FROM public.horas_extra WHERE id = ${registo_id} RETURNING id`;
      } else {
        if (!dataValida(data) || !duracaoValida) {
          return res.status(400).json({ erro: 'Verifica a data e a duração.' });
        }
        alterados = falta
          ? await sql`UPDATE public.faltas SET data = ${data}, minutos = ${minutos}, revisto = false WHERE id = ${registo_id} RETURNING id`
          : await sql`UPDATE public.horas_extra SET data = ${data}, minutos = ${minutos}, revisto = false WHERE id = ${registo_id} RETURNING id`;
      }
      if (!alterados.length) return res.status(404).json({ erro: 'O registo já não existe.' });
      return res.status(200).json({ ok: true });
    }

    if ((!falta && tipo !== 'extra') || !idValido || !dataValida(data) ||
        !duracaoValida) {
      return res.status(400).json({ erro: 'Verifica o funcionário, a data e a duração.' });
    }
    let inseridos;
    if (falta) {
      if (!dataValida(data_fim) || data_fim < data) {
        return res.status(400).json({ erro: 'A data de fim tem de ser igual ou posterior à data de início.' });
      }
      if (Date.parse(data_fim) - Date.parse(data) >= 366 * 86400000) {
        return res.status(400).json({ erro: 'Regista, no máximo, 366 dias de cada vez.' });
      }
      inseridos = await sql`INSERT INTO public.faltas (colaborador_id, data, minutos)
                SELECT c.id, ${data}::date + dia, ${minutos}::integer
                FROM generate_series(0, ${data_fim}::date - ${data}::date) AS periodo(dia)
                CROSS JOIN (SELECT id FROM public.colaboradores WHERE id = ${colaborador_id} AND ativo FOR SHARE) c
                RETURNING id`;
    } else {
      inseridos = await sql`INSERT INTO public.horas_extra (colaborador_id, data, minutos)
                SELECT id, ${data}::date, ${minutos}::integer FROM public.colaboradores
                WHERE id = ${colaborador_id} AND ativo FOR SHARE
                RETURNING id`;
    }
    if (!inseridos.length) return res.status(409).json({ erro: 'Seleciona um funcionário ativo.' });
    return res.status(201).json({ ok: true });
  } catch (error) {
    if (error.code === '23503') return res.status(400).json({ erro: 'O funcionário não existe.' });
    return res.status(500).json({ erro: 'Não foi possível aceder aos registos.' });
  }
};
