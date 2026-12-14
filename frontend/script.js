const API_BASE = '/api';

// Elementos do DOM
const apiLed = document.getElementById('api-led');
const apiStatus = document.getElementById('api-status');
const btnTestarApi = document.getElementById('btn-testar-api');
const mensagemSistema = document.getElementById('mensagem-sistema');

const formAluno = document.getElementById('form-aluno');
const formTitulo = document.getElementById('form-titulo');
const inputId = document.getElementById('aluno-id');
const inputNome = document.getElementById('nome');
const inputMatricula = document.getElementById('matricula');
const inputNota1 = document.getElementById('nota1');
const inputNota2 = document.getElementById('nota2');
const btnSalvar = document.getElementById('btn-salvar');
const btnCancelar = document.getElementById('btn-cancelar');

const formFiltroMatricula = document.getElementById('form-filtro-matricula');
const inputBuscaMatricula = document.getElementById('busca-matricula');

const formBuscaId = document.getElementById('form-busca-id');
const inputBuscaId = document.getElementById('busca-id');
const resultadoIdBox = document.getElementById('resultado-id');

const btnListarTodos = document.getElementById('btn-listar-todos');
const listaAlunosBody = document.getElementById('lista-alunos');
const totalAlunosSpan = document.getElementById('total-alunos');

function mostrarMensagem(texto, tipo = '') {
    mensagemSistema.textContent = texto;
    mensagemSistema.className = 'aviso-box' + (tipo ? ` ${tipo}` : '');
}

function escaparHtml(valor) {
    return String(valor ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function calcularMedia(n1, n2) {
    const a = Number(n1);
    const b = Number(n2);
    if (Number.isNaN(a) || Number.isNaN(b)) return '-';
    return ((a + b) / 2).toFixed(1);
}

// GET /
async function verificarApi() {
    apiStatus.textContent = 'Verificando...';
    apiLed.className = 'led';

    try {
        const res = await fetch(`${API_BASE}/`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || 'Erro na API');

        apiStatus.textContent = data.message || 'Online';
        apiLed.className = 'led online';
    } catch (erro) {
        apiStatus.textContent = 'Offline (verifique a porta 3333)';
        apiLed.className = 'led offline';
        mostrarMensagem(erro.message, 'erro');
    }
}

// GET /alunos ou GET /alunos?matricula=...
async function carregarAlunos(matricula = '') {
    try {
        const query = matricula ? `?matricula=${encodeURIComponent(matricula)}` : '';
        const res = await fetch(`${API_BASE}/alunos${query}`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.message || 'Erro ao buscar alunos');

        renderizarTabela(data);

        if (matricula) {
            mostrarMensagem(`Filtro aplicado (matrícula "${matricula}"): ${data.length} registro(s).`);
        }
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    }
}

function renderizarTabela(alunos) {
    totalAlunosSpan.textContent = alunos.length;

    if (!alunos.length) {
        listaAlunosBody.innerHTML = `
            <tr>
                <td colspan="7" class="vazio">Nenhum aluno encontrado.</td>
            </tr>
        `;
        return;
    }

    listaAlunosBody.innerHTML = alunos
        .map((aluno) => {
            return `
                <tr>
                    <td>${escaparHtml(aluno.id)}</td>
                    <td>${escaparHtml(aluno.nome)}</td>
                    <td>${escaparHtml(aluno.matricula)}</td>
                    <td>${escaparHtml(aluno.nota1)}</td>
                    <td>${escaparHtml(aluno.nota2)}</td>
                    <td><strong>${calcularMedia(aluno.nota1, aluno.nota2)}</strong></td>
                    <td>
                        <div class="acoes-linha">
                            <button type="button" data-editar="${aluno.id}">Editar</button>
                            <button type="button" class="btn-excluir" data-excluir="${aluno.id}">Excluir</button>
                        </div>
                    </td>
                </tr>
            `;
        })
        .join('');
}

// Prepara o formulário para edição (busca o aluno atual via GET /alunos/:id)
async function iniciarEdicao(id) {
    try {
        const res = await fetch(`${API_BASE}/alunos/${id}`);
        const data = await res.json();

        if (data.message && !data.id) {
            mostrarMensagem(data.message, 'erro');
            return;
        }

        inputId.value = data.id;
        inputNome.value = data.nome ?? '';
        inputMatricula.value = data.matricula ?? '';
        inputNota1.value = data.nota1 ?? '';
        inputNota2.value = data.nota2 ?? '';

        formTitulo.textContent = `Editando Aluno #${data.id} (PUT /alunos/${data.id})`;
        btnSalvar.textContent = 'Atualizar Aluno';
        btnCancelar.hidden = false;

        mostrarMensagem(`Editando aluno #${data.id} (${data.nome}).`);
        inputNome.focus();
    } catch (erro) {
        mostrarMensagem('Erro ao carregar dados do aluno para edição.', 'erro');
    }
}

function resetarFormulario() {
    formAluno.reset();
    inputId.value = '';
    formTitulo.textContent = 'Cadastrar Novo Aluno (POST /alunos)';
    btnSalvar.textContent = 'Salvar Aluno';
    btnCancelar.hidden = true;
}

// POST /alunos ou PUT /alunos/:id
formAluno.addEventListener('submit', async (event) => {
    event.preventDefault();

    const idEdicao = inputId.value;
    const payload = {
        nome: inputNome.value.trim(),
        matricula: inputMatricula.value.trim(),
        nota1: Number(inputNota1.value),
        nota2: Number(inputNota2.value),
    };

    try {
        const url = idEdicao ? `${API_BASE}/alunos/${idEdicao}` : `${API_BASE}/alunos`;
        const method = idEdicao ? 'PUT' : 'POST';

        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        const data = await res.json();

        if (!res.ok || (data.message && !data.id)) {
            throw new Error(data.message || 'Erro ao salvar aluno.');
        }

        if (idEdicao) {
            mostrarMensagem(`Aluno #${data.id} atualizado com sucesso!`, 'sucesso');
        } else {
            mostrarMensagem(`Aluno "${data.nome}" cadastrado com ID #${data.id}!`, 'sucesso');
        }

        resetarFormulario();
        await carregarAlunos();
    } catch (erro) {
        mostrarMensagem(erro.message, 'erro');
    }
});

btnCancelar.addEventListener('click', () => {
    resetarFormulario();
    mostrarMensagem('Edição cancelada.');
});

// Filtro por matrícula: GET /alunos?matricula=...
formFiltroMatricula.addEventListener('submit', async (event) => {
    event.preventDefault();
    const matricula = inputBuscaMatricula.value.trim();
    await carregarAlunos(matricula);
});

// Busca individual: GET /alunos/:id
formBuscaId.addEventListener('submit', async (event) => {
    event.preventDefault();
    const id = inputBuscaId.value.trim();

    if (!id) {
        mostrarMensagem('Informe um ID para buscar.', 'erro');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/alunos/${encodeURIComponent(id)}`);
        const data = await res.json();

        resultadoIdBox.hidden = false;

        if (data.message && !data.id) {
            resultadoIdBox.innerHTML = `<strong>Resultado:</strong> ${escaparHtml(data.message)}`;
            mostrarMensagem(data.message, 'erro');
            return;
        }

        resultadoIdBox.innerHTML = `
            <strong>Aluno #${escaparHtml(data.id)}</strong><br>
            Nome: ${escaparHtml(data.nome)}<br>
            Matrícula: ${escaparHtml(data.matricula)}<br>
            Notas: ${escaparHtml(data.nota1)} e ${escaparHtml(data.nota2)} (Média: ${calcularMedia(data.nota1, data.nota2)})
        `;
        mostrarMensagem(`Aluno #${data.id} localizado.`, 'sucesso');
    } catch (erro) {
        mostrarMensagem('Erro ao buscar aluno por ID.', 'erro');
    }
});

// Listar todos: GET /alunos
btnListarTodos.addEventListener('click', async () => {
    inputBuscaMatricula.value = '';
    resultadoIdBox.hidden = true;
    await carregarAlunos();
    mostrarMensagem('Lista completa recarregada.');
});

// Delegação de clique para Editar e Excluir (DELETE /alunos/:id)
listaAlunosBody.addEventListener('click', async (event) => {
    const btnEditar = event.target.closest('[data-editar]');
    const btnExcluir = event.target.closest('[data-excluir]');

    if (btnEditar) {
        iniciarEdicao(btnEditar.dataset.editar);
        return;
    }

    if (btnExcluir) {
        const id = btnExcluir.dataset.excluir;
        if (!confirm(`Deseja realmente excluir o aluno #${id}?`)) return;

        try {
            const res = await fetch(`${API_BASE}/alunos/${id}`, { method: 'DELETE' });
            const data = await res.json();

            if (!res.ok) throw new Error(data.message || 'Erro ao excluir.');

            if (inputId.value === String(id)) {
                resetarFormulario();
            }

            mostrarMensagem(data.message || 'Aluno excluído.', 'sucesso');
            await carregarAlunos();
        } catch (erro) {
            mostrarMensagem(erro.message, 'erro');
        }
    }
});

btnTestarApi.addEventListener('click', verificarApi);

// Inicialização
verificarApi();
carregarAlunos();
