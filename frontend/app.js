const API_BASE = window.location.port === '3333' ? '' : 'http://localhost:3333';

const STORAGE_TOKEN = 'cf_token';
const STORAGE_USER = 'cf_usuario';

const state = {
    token: localStorage.getItem(STORAGE_TOKEN) || null,
    usuario: JSON.parse(localStorage.getItem(STORAGE_USER) || 'null'),
    lancamentos: [],
};

// Elementos
const feedbackBanner = document.getElementById('feedback-banner');
const barraUsuario = document.getElementById('barra-usuario');
const usuarioInfo = document.getElementById('usuario-info');
const btnSair = document.getElementById('btn-sair');

const authView = document.getElementById('auth-view');
const appView = document.getElementById('app-view');

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const formLogin = document.getElementById('form-login');
const formRegister = document.getElementById('form-register');

const filtroMes = document.getElementById('filtro-mes');
const filtroAno = document.getElementById('filtro-ano');
const filtroTipo = document.getElementById('filtro-tipo');
const filtroCategoria = document.getElementById('filtro-categoria');

const resumoProventos = document.getElementById('resumo-proventos');
const resumoDespesas = document.getElementById('resumo-despesas');
const resumoSaldo = document.getElementById('resumo-saldo');
const resumoQtd = document.getElementById('resumo-qtd');

const formLancamento = document.getElementById('form-lancamento');
const formLancamentoTitulo = document.getElementById('form-lancamento-titulo');
const inputLancId = document.getElementById('lancamento-id');
const inputLancTipo = document.getElementById('lanc-tipo');
const inputLancDescricao = document.getElementById('lanc-descricao');
const inputLancValor = document.getElementById('lanc-valor');
const inputLancData = document.getElementById('lanc-data');
const inputLancCategoria = document.getElementById('lanc-categoria');
const btnSalvarLancamento = document.getElementById('btn-salvar-lancamento');
const btnCancelarEdicao = document.getElementById('btn-cancelar-edicao');

const tabelaLancamentos = document.getElementById('tabela-lancamentos');

function mostrarMensagem(texto, tipo = '') {
    feedbackBanner.textContent = texto;
    feedbackBanner.className = 'caixa-aviso' + (tipo ? ` ${tipo}` : '');
}

function formatarMoeda(valor) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(Number(valor) || 0);
}

function formatarDataBR(dataISO) {
    if (!dataISO || !dataISO.includes('-')) return dataISO || '-';
    const [ano, mes, dia] = dataISO.split('-');
    return `${dia}/${mes}/${ano}`;
}

function escaparHtml(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function dataHojeISO() {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, '0');
    const dia = String(hoje.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
}

async function apiRequest(caminho, opcoes = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...(opcoes.headers || {}),
    };

    if (state.token) {
        headers.Authorization = `Bearer ${state.token}`;
    }

    const resposta = await fetch(`${API_BASE}${caminho}`, {
        ...opcoes,
        headers,
    });

    const dados = await resposta.json().catch(() => ({}));

    if (resposta.status === 401 && state.token && !caminho.startsWith('/auth/login')) {
        encerrarSessao(dados.message || 'Sessão expirada. Faça login novamente.');
        throw new Error(dados.message || 'Sessão expirada.');
    }

    if (!resposta.ok) {
        throw new Error(dados.message || 'Erro ao processar requisição.');
    }

    return dados;
}

function salvarSessao(token, usuario) {
    state.token = token;
    state.usuario = usuario;
    localStorage.setItem(STORAGE_TOKEN, token);
    localStorage.setItem(STORAGE_USER, JSON.stringify(usuario));
}

function encerrarSessao(aviso = '') {
    state.token = null;
    state.usuario = null;
    state.lancamentos = [];
    localStorage.removeItem(STORAGE_TOKEN);
    localStorage.removeItem(STORAGE_USER);
    resetarFormularioLancamento();
    atualizarTela();

    if (aviso) {
        mostrarMensagem(aviso, 'erro');
    }
}

function alternarAbaAuth(modo) {
    const isLogin = modo === 'login';
    tabLogin.classList.toggle('ativa', isLogin);
    tabRegister.classList.toggle('ativa', !isLogin);
    tabLogin.setAttribute('aria-selected', String(isLogin));
    tabRegister.setAttribute('aria-selected', String(!isLogin));
    formLogin.hidden = !isLogin;
    formRegister.hidden = isLogin;
}

function inicializarPeriodoPadrao() {
    const hoje = new Date();
    filtroMes.value = String(hoje.getMonth() + 1);
    filtroAno.value = String(hoje.getFullYear());
    inputLancData.value = dataHojeISO();
}

function montarQueryPeriodo(incluirFiltrosLista = false) {
    const params = new URLSearchParams();
    if (filtroMes.value) params.set('mes', filtroMes.value);
    if (filtroAno.value) params.set('ano', filtroAno.value);

    if (incluirFiltrosLista) {
        if (filtroTipo.value) params.set('tipo', filtroTipo.value);
        if (filtroCategoria.value.trim()) {
            params.set('categoria', filtroCategoria.value.trim());
        }
    }

    const qs = params.toString();
    return qs ? `?${qs}` : '';
}

async function carregarPainel() {
    try {
        const [lancamentos, resumo] = await Promise.all([
            apiRequest(`/lancamentos${montarQueryPeriodo(true)}`),
            apiRequest(`/lancamentos/resumo${montarQueryPeriodo(false)}`),
        ]);

        state.lancamentos = lancamentos;
        renderizarResumo(resumo);
        renderizarTabela(lancamentos);
    } catch (erro) {
        if (state.token) {
            mostrarMensagem(erro.message, 'erro');
        }
    }
}

function renderizarResumo(resumo) {
    resumoProventos.textContent = formatarMoeda(resumo.totalProventos);
    resumoDespesas.textContent = formatarMoeda(resumo.totalDespesas);
    resumoSaldo.textContent = formatarMoeda(resumo.saldo);
    resumoQtd.textContent = resumo.quantidadeLancamentos;

    resumoSaldo.classList.remove('valor-provento', 'valor-despesa');
    if (resumo.saldo > 0) {
        resumoSaldo.classList.add('valor-provento');
    } else if (resumo.saldo < 0) {
        resumoSaldo.classList.add('valor-despesa');
    }
}

function renderizarTabela(lista) {
    if (!lista.length) {
        tabelaLancamentos.innerHTML = `
            <tr>
                <td colspan="7" class="celula-vazia">Nenhum lançamento encontrado para este filtro.</td>
            </tr>
        `;
        return;
    }

    tabelaLancamentos.innerHTML = lista
        .map((item) => {
            const classeValor = item.tipo === 'provento' ? 'valor-provento' : 'valor-despesa';
            const sinal = item.tipo === 'provento' ? '+' : '-';
            const rotuloTipo = item.tipo === 'provento' ? 'Provento' : 'Despesa';

            return `
                <tr>
                    <td>#${escaparHtml(item.id)}</td>
                    <td>${escaparHtml(formatarDataBR(item.data))}</td>
                    <td>${escaparHtml(item.descricao)}</td>
                    <td>${escaparHtml(item.categoria)}</td>
                    <td>${rotuloTipo}</td>
                    <td class="${classeValor}"><strong>${sinal} ${formatarMoeda(item.valor)}</strong></td>
                    <td>
                        <div class="acoes-linha">
                            <button type="button" data-editar="${item.id}">Editar</button>
                            <button type="button" class="btn-excluir" data-excluir="${item.id}">Excluir</button>
                        </div>
                    </td>
                </tr>
            `;
        })
        .join('');
}

function preencherFormularioEdicao(lancamento) {
    inputLancId.value = lancamento.id;
    inputLancTipo.value = lancamento.tipo;
    inputLancDescricao.value = lancamento.descricao;
    inputLancValor.value = lancamento.valor;
    inputLancData.value = lancamento.data;
    inputLancCategoria.value = lancamento.categoria;

    formLancamentoTitulo.textContent = `Editando Lançamento #${lancamento.id}`;
    btnSalvarLancamento.textContent = 'Atualizar';
    btnCancelarEdicao.hidden = false;
    mostrarMensagem(`Editando lançamento #${lancamento.id} (${lancamento.descricao}).`);
    inputLancDescricao.focus();
}

function resetarFormularioLancamento() {
    formLancamento.reset();
    inputLancId.value = '';
    inputLancData.value = dataHojeISO();
    formLancamentoTitulo.textContent = 'Novo Lançamento';
    btnSalvarLancamento.textContent = 'Salvar Lançamento';
    btnCancelarEdicao.hidden = true;
}

function atualizarTela() {
    const autenticado = Boolean(state.token && state.usuario);
    authView.hidden = autenticado;
    appView.hidden = !autenticado;
    barraUsuario.hidden = !autenticado;

    if (autenticado) {
        usuarioInfo.textContent = `${state.usuario.nome} (${state.usuario.email})`;
        carregarPainel();
    }
}

// Eventos de autenticação
tabLogin.addEventListener('click', () => alternarAbaAuth('login'));
tabRegister.addEventListener('click', () => alternarAbaAuth('register'));

formRegister.addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = {
        nome: document.getElementById('reg-nome').value.trim(),
        email: document.getElementById('reg-email').value.trim(),
        senha: document.getElementById('reg-senha').value,
    };

    try {
        await apiRequest('/auth/register', {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        mostrarMensagem('Usuário cadastrado com sucesso! Agora faça login.', 'sucesso');
        formRegister.reset();
        document.getElementById('login-email').value = payload.email;
        alternarAbaAuth('login');
        document.getElementById('login-senha').focus();
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    }
});

formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = {
        email: document.getElementById('login-email').value.trim(),
        senha: document.getElementById('login-senha').value,
    };

    try {
        const dados = await apiRequest('/auth/login', {
            method: 'POST',
            body: JSON.stringify(payload),
        });

        salvarSessao(dados.token, dados.usuario);
        formLogin.reset();
        inicializarPeriodoPadrao();
        mostrarMensagem(`Login realizado! Bem-vindo(a), ${dados.usuario.nome}.`, 'sucesso');
        atualizarTela();
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    }
});

btnSair.addEventListener('click', () => {
    encerrarSessao();
    mostrarMensagem('Você saiu da sua conta.');
});

// Eventos do formulário de lançamento
formLancamento.addEventListener('submit', async (event) => {
    event.preventDefault();

    const idEdicao = inputLancId.value;
    const payload = {
        tipo: inputLancTipo.value,
        descricao: inputLancDescricao.value.trim(),
        valor: Number(inputLancValor.value),
        data: inputLancData.value,
        categoria: inputLancCategoria.value.trim(),
    };

    try {
        if (idEdicao) {
            await apiRequest(`/lancamentos/${idEdicao}`, {
                method: 'PUT',
                body: JSON.stringify(payload),
            });
            mostrarMensagem(`Lançamento #${idEdicao} atualizado com sucesso!`, 'sucesso');
        } else {
            await apiRequest('/lancamentos', {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            mostrarMensagem('Lançamento registrado com sucesso!', 'sucesso');
        }

        resetarFormularioLancamento();
        await carregarPainel();
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    }
});

btnCancelarEdicao.addEventListener('click', () => {
    resetarFormularioLancamento();
    mostrarMensagem('Edição cancelada.');
});

// Filtros
filtroMes.addEventListener('change', carregarPainel);
filtroAno.addEventListener('change', carregarPainel);
filtroTipo.addEventListener('change', carregarPainel);
filtroCategoria.addEventListener('input', carregarPainel);

// Editar e Excluir (com confirmação nativa confirm())
tabelaLancamentos.addEventListener('click', async (event) => {
    const btnEditar = event.target.closest('[data-editar]');
    const btnExcluir = event.target.closest('[data-excluir]');

    if (btnEditar) {
        const id = Number(btnEditar.dataset.editar);
        const item = state.lancamentos.find((l) => l.id === id);
        if (item) preencherFormularioEdicao(item);
        return;
    }

    if (btnExcluir) {
        const id = Number(btnExcluir.dataset.excluir);
        const item = state.lancamentos.find((l) => l.id === id);
        if (!item) return;

        const confirmou = confirm(
            `Tem certeza que deseja excluir "${item.descricao}" (${formatarMoeda(item.valor)})?`
        );
        if (!confirmou) return;

        try {
            await apiRequest(`/lancamentos/${id}`, { method: 'DELETE' });

            if (Number(inputLancId.value) === id) {
                resetarFormularioLancamento();
            }

            mostrarMensagem('Lançamento excluído com sucesso.', 'sucesso');
            await carregarPainel();
        } catch (erro) {
            mostrarMensagem(erro.message, 'erro');
        }
    }
});

// Inicialização
inicializarPeriodoPadrao();
atualizarTela();