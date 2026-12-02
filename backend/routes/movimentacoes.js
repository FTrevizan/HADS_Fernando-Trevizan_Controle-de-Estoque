import { Router } from 'express';
import { pool } from '../db.js';
import { autenticar, exigirPerfil } from '../middleware/auth.js';

const router = Router();

// Todas as rotas daqui exigem login
router.use(autenticar);

// Permissões usadas em cada rota:
// gerenciar = pode registrar entradas e saídas
// consultar = pode só ver o histórico (inclui COMPRAS)
const gerenciar = exigirPerfil('ADMINISTRADOR', 'ALMOXARIFADO');
const consultar = exigirPerfil('ADMINISTRADOR', 'ALMOXARIFADO', 'COMPRAS');

// Erro de regra de negócio (ex.: estoque insuficiente), com o status HTTP já definido
class ErroNegocio extends Error {
    constructor(status, mensagem) {
        super(mensagem);
        this.status = status;
    }
}


// Busca o produto e BLOQUEIA a linha no banco (FOR UPDATE) até o fim da transação.
// Isso evita que duas movimentações ao mesmo tempo alterem o estoque errado.
// Também já calcula se o produto está vencido.
async function bloquearProduto(cliente, id) {
    const { rows } = await cliente.query(
        `SELECT id_produto, nome, ativo, estoque_atual,
            (validade IS NOT NULL AND validade < CURRENT_DATE) AS vencido
       FROM produto
      WHERE id_produto = $1
        FOR UPDATE`,
        [id]
    );
    if (!rows[0]) throw new ErroNegocio(404, 'Produto não encontrado.');
    if (!rows[0].ativo) throw new ErroNegocio(409, 'Produto desativado.');
    return rows[0];
}

// Executa uma ação dentro de uma TRANSAÇÃO:
// se tudo der certo -> COMMIT (salva tudo)
// se algo falhar    -> ROLLBACK (desfaz tudo, nada fica pela metade)
// Também trata os erros e envia a resposta.
async function executar(res, acao) {
    const cliente = await pool.connect(); // pega uma conexão exclusiva do pool
    try {
        await cliente.query('BEGIN');
        const resultado = await acao(cliente);
        await cliente.query('COMMIT');
        res.status(201).json(resultado);
    } catch (erro) {
        await cliente.query('ROLLBACK');
        if (erro instanceof ErroNegocio) {
            return res.status(erro.status).json({ erro: erro.message });
        }
        // 23503 = chave estrangeira inválida (funcionário que não existe)
        if (erro.code === '23503') {
            return res.status(400).json({ erro: 'Funcionário inválido.' });
        }
        // 23514 = violou uma regra CHECK do banco (ex.: estoque ficaria negativo)
        if (erro.code === '23514') {
            return res.status(409).json({ erro: 'Operação inválida para o estoque atual.' });
        }
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao registrar movimentação.' });
    } finally {
        cliente.release(); // devolve a conexão ao pool, sempre
    }
}

// Converte a quantidade para número; só aceita inteiro maior que zero (senão retorna null)
function lerQuantidade(valor) {
    const q = Number(valor);
    return Number.isInteger(q) && q > 0 ? q : null;
}

// POST /entrada -> registra entrada de material e SOMA no estoque
router.post('/entrada', gerenciar, async (req, res) => {
    const idProduto = Number(req.body?.id_produto);
    const quantidade = lerQuantidade(req.body?.quantidade);

    if (!Number.isInteger(idProduto)) return res.status(400).json({ erro: 'Selecione o produto.' });
    if (!quantidade) return res.status(400).json({ erro: 'Informe uma quantidade inteira maior que zero.' });

    await executar(res, async (c) => {
        await bloquearProduto(c, idProduto);

        // 1) Grava a movimentação já como concluída
        const mov = await c.query(
            `INSERT INTO movimentacao
         (id_produto, id_responsavel, quantidade, operacao, status, data_conclusao)
       VALUES ($1, $2, $3, 'ENTRADA', 'CONCLUIDA', NOW())
       RETURNING id_movimentacao`,
            [idProduto, req.usuario.id, quantidade]
        );
        // 2) Atualiza o estoque do produto
        const prod = await c.query(
            `UPDATE produto SET estoque_atual = estoque_atual + $1
        WHERE id_produto = $2 RETURNING estoque_atual`,
            [quantidade, idProduto]
        );

        return {
            id_movimentacao: mov.rows[0].id_movimentacao,
            operacao: 'ENTRADA',
            quantidade,
            estoque_atual: prod.rows[0].estoque_atual,
        };
    });
});

// POST /saida -> registra retirada de material e SUBTRAI do estoque
router.post('/saida', gerenciar, async (req, res) => {
    const idProduto = Number(req.body?.id_produto);
    const idRetirada = Number(req.body?.id_func_retirada);
    // Solicitante é opcional (quem pediu pode ser diferente de quem retirou)
    const idSolicitante = req.body?.id_func_solicitante ? Number(req.body.id_func_solicitante) : null;
    const quantidade = lerQuantidade(req.body?.quantidade);

    if (!Number.isInteger(idProduto)) return res.status(400).json({ erro: 'Selecione o produto.' });
    if (!Number.isInteger(idRetirada)) return res.status(400).json({ erro: 'Informe quem está retirando.' });
    if (!quantidade) return res.status(400).json({ erro: 'Informe uma quantidade inteira maior que zero.' });

    await executar(res, async (c) => {
        const produto = await bloquearProduto(c, idProduto);

        // Regras: não entrega item vencido nem mais do que tem em estoque
        if (produto.vencido) {
            throw new ErroNegocio(409, 'EPI com validade vencida não pode ser entregue.');
        }
        if (produto.estoque_atual < quantidade) {
            throw new ErroNegocio(409, `Estoque insuficiente. Disponível: ${produto.estoque_atual}.`);
        }

        // Confere se o funcionário existe e está ativo, e pega o setor atual dele
        const func = await c.query(
            'SELECT setor, ativo FROM funcionario WHERE id_funcionario = $1',
            [idRetirada]
        );
        if (!func.rows[0]) throw new ErroNegocio(404, 'Funcionário não encontrado.');
        if (!func.rows[0].ativo) throw new ErroNegocio(409, 'Funcionário inativo.');

        // 1) Grava a saída, guardando o setor do funcionário naquele momento
        const mov = await c.query(
            `INSERT INTO movimentacao
         (id_produto, id_responsavel, id_func_solicitante, id_func_retirada,
          quantidade, operacao, status, setor_na_data, data_conclusao)
       VALUES ($1, $2, $3, $4, $5, 'SAIDA', 'CONCLUIDA', $6, NOW())
       RETURNING id_movimentacao`,
            [idProduto, req.usuario.id, idSolicitante, idRetirada, quantidade, func.rows[0].setor]
        );
        // 2) Baixa o estoque
        const prod = await c.query(
            `UPDATE produto SET estoque_atual = estoque_atual - $1
        WHERE id_produto = $2 RETURNING estoque_atual`,
            [quantidade, idProduto]
        );

        return {
            id_movimentacao: mov.rows[0].id_movimentacao,
            operacao: 'SAIDA',
            quantidade,
            estoque_atual: prod.rows[0].estoque_atual,
        };
    });
});

// GET / -> histórico de movimentações com filtros opcionais
// Por padrão mostra só as CONCLUIDAS; status=TODAS mostra tudo
router.get('/', consultar, async (req, res) => {
    const { produto, funcionario, operacao, de, ate } = req.query;
    const status = (req.query.status || 'CONCLUIDA').toUpperCase();
    const cond = [];
    const val = [];

    // Monta o WHERE conforme os filtros enviados
    if (status !== 'TODAS') {
        val.push(status);
        cond.push(`m.status = $${val.length}`);
    }
    if (produto) {
        val.push(Number(produto));
        cond.push(`m.id_produto = $${val.length}`);
    }
    if (funcionario) {
        val.push(Number(funcionario));
        cond.push(`m.id_func_retirada = $${val.length}`);
    }
    if (operacao === 'ENTRADA' || operacao === 'SAIDA') {
        val.push(operacao);
        cond.push(`m.operacao = $${val.length}`);
    }
    // Usa a data de conclusão; se não tiver (pendente), usa a data de criação
    if (de) {
        val.push(de);
        cond.push(`COALESCE(m.data_conclusao, m.data_hora) >= $${val.length}::date`);
    }
    if (ate) {
        val.push(ate);
        cond.push(`COALESCE(m.data_conclusao, m.data_hora) < ($${val.length}::date + 1)`);
    }

    const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';

    try {
        // Traz a movimentação com produto e os 3 funcionários envolvidos:
        // responsável (registrou), quem retirou e quem solicitou
        const { rows } = await pool.query(
            `SELECT m.id_movimentacao, m.operacao, m.status, m.quantidade, m.setor_na_data,
              COALESCE(m.data_conclusao, m.data_hora) AS data,
              p.codigo, p.nome AS produto, p.tamanho,
              resp.nome AS responsavel,
              ret.nome  AS retirou,
              sol.nome  AS solicitante
         FROM movimentacao m
         JOIN produto p ON p.id_produto = m.id_produto
         LEFT JOIN funcionario resp ON resp.id_funcionario = m.id_responsavel
         LEFT JOIN funcionario ret  ON ret.id_funcionario  = m.id_func_retirada
         LEFT JOIN funcionario sol  ON sol.id_funcionario  = m.id_func_solicitante
         ${where}
        ORDER BY COALESCE(m.data_conclusao, m.data_hora) DESC, m.id_movimentacao DESC
        LIMIT 200`,
            val
        );
        res.json(rows);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao listar movimentações.' });
    }
});

export default router;