const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const SECRET = 'chave_secreta_aula_jwt_2026';

let usuarios = [];
let proximoUsuarioId = 1;

let lancamentos = [];
let proximoLancamentoId = 1;

app.use(cors());
app.use(express.json());

// Serve os arquivos do frontend na mesma porta (http://localhost:3333)
app.use(express.static(path.join(__dirname, '..', '..', 'frontend')));

// Middleware de autenticação com JWT
function verificarToken(request, response, next) {
    const authHeader = request.headers.authorization;

    if (!authHeader) {
        return response.status(401).json({
            message: 'Token não informado.'
        });
    }

    const partes = authHeader.split(' ');
    if (partes.length !== 2 || partes[0] !== 'Bearer') {
        return response.status(401).json({
            message: 'Formato de token inválido.'
        });
    }

    const token = partes[1];

    try {
        const dadosToken = jwt.verify(token, SECRET);
        request.usuario = dadosToken;
        return next();
    } catch (erro) {
        return response.status(401).json({
            message: 'Token inválido ou expirado.'
        });
    }
}

// Rota inicial da API
app.get('/api', (request, response) => {
    return response.json({
        message: 'Api de controle financeiro funcionando...'
    });
});

// ==================== ROTAS DE AUTENTICAÇÃO ====================

app.post('/auth/register', async (request, response) => {
    const { nome, email, senha } = request.body;

    if (!nome || !email || !senha) {
        return response.status(400).json({
            message: 'Nome, e-mail e senha são obrigatórios.'
        });
    }

    if (String(senha).length < 6) {
        return response.status(400).json({
            message: 'A senha deve ter no mínimo 6 caracteres.'
        });
    }

    const emailFormatado = String(email).trim().toLowerCase();

    const usuarioExistente = usuarios.find((usuario) => {
        return usuario.email === emailFormatado;
    });

    if (usuarioExistente) {
        return response.status(409).json({
            message: 'Já existe um usuário cadastrado com este e-mail.'
        });
    }

    const senhaHash = await bcrypt.hash(String(senha), 10);

    const novoUsuario = {
        id: proximoUsuarioId,
        nome: String(nome).trim(),
        email: emailFormatado,
        senhaHash
    };

    usuarios.push(novoUsuario);
    proximoUsuarioId++;

    return response.status(201).json({
        message: 'Usuário cadastrado com sucesso.',
        usuario: {
            id: novoUsuario.id,
            nome: novoUsuario.nome,
            email: novoUsuario.email
        }
    });
});

// Login e geração do JWT com prazo de expiração
app.post('/auth/login', async (request, response) => {
    const { email, senha } = request.body;

    if (!email || !senha) {
        return response.status(400).json({
            message: 'Informe e-mail e senha.'
        });
    }

    const emailFormatado = String(email).trim().toLowerCase();

    const usuario = usuarios.find((u) => {
        return u.email === emailFormatado;
    });

    if (!usuario) {
        return response.status(401).json({
            message: 'E-mail ou senha inválidos.'
        });
    }

    const senhaCorreta = await bcrypt.compare(String(senha), usuario.senhaHash);

    if (!senhaCorreta) {
        return response.status(401).json({
            message: 'E-mail ou senha inválidos.'
        });
    }

    const token = jwt.sign(
        {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email
        },
        SECRET,
        { expiresIn: '2h' }
    );

    return response.status(200).json({
        message: 'Login realizado com sucesso.',
        token,
        usuario: {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email
        }
    });
});

// ==================== ROTAS DE LANÇAMENTOS ====================

app.post('/lancamentos', verificarToken, (request, response) => {
    const { descricao, tipo, valor, categoria, data } = request.body;

    if (!descricao || !tipo || valor === undefined || valor === '' || !categoria || !data) {
        return response.status(400).json({
            message: 'Todos os campos (descrição, tipo, valor, categoria e data) são obrigatórios.'
        });
    }

    if (tipo !== 'despesa' && tipo !== 'provento') {
        return response.status(400).json({
            message: 'O tipo deve ser "despesa" ou "provento".'
        });
    }

    const valorNumerico = Number(valor);
    if (isNaN(valorNumerico) || valorNumerico <= 0) {
        return response.status(400).json({
            message: 'O valor deve ser um número positivo maior que zero.'
        });
    }

    const lancamento = {
        id: proximoLancamentoId,
        descricao: String(descricao).trim(),
        tipo,
        valor: valorNumerico,
        categoria: String(categoria).trim(),
        data,
        usuarioId: request.usuario.id
    };

    lancamentos.push(lancamento);
    proximoLancamentoId++;

    return response.status(201).json(lancamento);
});

// Resumo mensal (somente dados do usuário autenticado; saldo pode ser negativo)
app.get('/lancamentos/resumo', verificarToken, (request, response) => {
    const { mes, ano } = request.query;

    let meusLancamentos = lancamentos.filter((item) => {
        return item.usuarioId === request.usuario.id;
    });

    if (ano) {
        meusLancamentos = meusLancamentos.filter((item) => {
            const anoItem = item.data.split('-')[0];
            return Number(anoItem) === Number(ano);
        });
    }

    if (mes) {
        meusLancamentos = meusLancamentos.filter((item) => {
            const mesItem = item.data.split('-')[1];
            return Number(mesItem) === Number(mes);
        });
    }

    let totalProventos = 0;
    let totalDespesas = 0;

    meusLancamentos.forEach((item) => {
        if (item.tipo === 'provento') {
            totalProventos += item.valor;
        } else {
            totalDespesas += item.valor;
        }
    });

    const saldo = totalProventos - totalDespesas;

    return response.status(200).json({
        totalProventos,
        totalDespesas,
        saldo,
        quantidadeLancamentos: meusLancamentos.length
    });
});

// Listar lançamentos do usuário autenticado (com filtros opcionais)
app.get('/lancamentos', verificarToken, (request, response) => {
    const { mes, ano, tipo, categoria } = request.query;

    if (tipo && tipo !== 'despesa' && tipo !== 'provento') {
        return response.status(400).json({
            message: 'Filtro de tipo inválido. Use "despesa" ou "provento".'
        });
    }

    let resultado = lancamentos.filter((item) => {
        return item.usuarioId === request.usuario.id;
    });

    if (ano) {
        resultado = resultado.filter((item) => {
            const anoItem = item.data.split('-')[0];
            return Number(anoItem) === Number(ano);
        });
    }

    if (mes) {
        resultado = resultado.filter((item) => {
            const mesItem = item.data.split('-')[1];
            return Number(mesItem) === Number(mes);
        });
    }

    if (tipo) {
        resultado = resultado.filter((item) => {
            return item.tipo === tipo;
        });
    }

    if (categoria) {
        resultado = resultado.filter((item) => {
            return item.categoria.toLowerCase().includes(String(categoria).toLowerCase());
        });
    }

    return response.status(200).json(resultado);
});

// Consultar lançamento por ID (somente se pertencer ao usuário logado)
app.get('/lancamentos/:id', verificarToken, (request, response) => {
    const id = Number(request.params.id);

    const lancamento = lancamentos.find((item) => {
        return item.id === id;
    });

    if (!lancamento) {
        return response.status(404).json({
            message: 'Lançamento não encontrado.'
        });
    }

    if (lancamento.usuarioId !== request.usuario.id) {
        return response.status(403).json({
            message: 'Acesso negado: este lançamento pertence a outro usuário.'
        });
    }

    return response.status(200).json(lancamento);
});

// Editar lançamento por ID (somente se pertencer ao usuário logado)
app.put('/lancamentos/:id', verificarToken, (request, response) => {
    const id = Number(request.params.id);
    const { descricao, tipo, valor, categoria, data } = request.body;

    const lancamentoEncontrado = lancamentos.find((item) => {
        return item.id === id;
    });

    if (!lancamentoEncontrado) {
        return response.status(404).json({
            message: 'Lançamento não encontrado.'
        });
    }

    if (lancamentoEncontrado.usuarioId !== request.usuario.id) {
        return response.status(403).json({
            message: 'Acesso negado: você não pode alterar lançamentos de outro usuário.'
        });
    }

    if (!descricao || !tipo || valor === undefined || valor === '' || !categoria || !data) {
        return response.status(400).json({
            message: 'Todos os campos (descrição, tipo, valor, categoria e data) são obrigatórios.'
        });
    }

    if (tipo !== 'despesa' && tipo !== 'provento') {
        return response.status(400).json({
            message: 'O tipo deve ser "despesa" ou "provento".'
        });
    }

    const valorNumerico = Number(valor);
    if (isNaN(valorNumerico) || valorNumerico <= 0) {
        return response.status(400).json({
            message: 'O valor deve ser um número positivo maior que zero.'
        });
    }

    const lancamentoAtualizado = {
        id,
        descricao: String(descricao).trim(),
        tipo,
        valor: valorNumerico,
        categoria: String(categoria).trim(),
        data,
        usuarioId: request.usuario.id
    };

    lancamentos = lancamentos.map((item) => {
        if (item.id === id) {
            return lancamentoAtualizado;
        }
        return item;
    });

    return response.status(200).json(lancamentoAtualizado);
});

// Excluir lançamento por ID (somente se pertencer ao usuário logado)
app.delete('/lancamentos/:id', verificarToken, (request, response) => {
    const id = Number(request.params.id);

    const lancamentoEncontrado = lancamentos.find((item) => {
        return item.id === id;
    });

    if (!lancamentoEncontrado) {
        return response.status(404).json({
            message: 'Lançamento não encontrado.'
        });
    }

    if (lancamentoEncontrado.usuarioId !== request.usuario.id) {
        return response.status(403).json({
            message: 'Acesso negado: você não pode excluir lançamentos de outro usuário.'
        });
    }

    lancamentos = lancamentos.filter((item) => {
        return item.id !== id;
    });

    return response.status(200).json({
        message: 'Lançamento excluído com sucesso.'
    });
});

app.listen(3333, () => {
    console.log('Api executando na porta 3333');
});