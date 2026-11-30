const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

// FRONTEND
app.use(express.static(path.join(__dirname, "../front-end")));

const DB_FILE = path.join(__dirname, "db.json");

function readDB() {
    if (!fs.existsSync(DB_FILE)) {
        const initialDB = {
            usuarios: [
                { usuario: "triagem", senha: "123", tipo: "triagem" },
                { usuario: "medico", senha: "123", tipo: "medico" },
                { usuario: "atendimento", senha: "123", tipo: "atendimento" },
                { usuario: "alta", senha: "123", tipo: "alta" }
            ],
            pacientes: [],
            triagens: [],
            consultas: [],
            medicamentos: [
                { nome: "Paracetamol", quantidade: 50 },
                { nome: "Dipirona", quantidade: 40 },
                { nome: "Ibuprofeno", quantidade: 30 },
                { nome: "Amoxicilina", quantidade: 20 }
            ],
            altas: [],
            atestados: [],
            tv: {
                chamadaAtual: null,
                historico: []
            }
        };
        writeDB(initialDB);
        return initialDB;
    }

    const data = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    data.usuarios = data.usuarios || [];
    data.pacientes = data.pacientes || [];
    data.triagens = data.triagens || [];
    data.consultas = data.consultas || [];
    data.medicamentos = data.medicamentos || [];
    data.altas = data.altas || [];
    data.atestados = data.atestados || [];
    if (!data.tv) {
        data.tv = { chamadaAtual: null, historico: [] };
    }
    return data;
}

function writeDB(data) {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// LOGIN
app.post("/login", (req, res) => {
    const db = readDB();
    const user = db.usuarios.find(
        u => u.usuario === req.body.usuario && u.senha === req.body.senha
    );

    if (!user) {
        return res.status(401).json({ erro: "Login invalido" });
    }

    res.json(user);
});

// ATENDIMENTO
app.post("/atendimento", (req, res) => {
    const nome = (req.body.nome || "").trim();
    const cpf = (req.body.cpf || "").trim();
    const tipo = req.body.tipo || "Convenio";

    if (!nome || !cpf) {
        return res.status(400).json({ erro: "Nome e CPF sao obrigatorios" });
    }

    const db = readDB();
    const paciente = {
        id: Date.now(),
        nome,
        cpf,
        tipo,
        status: "triagem",
        createdAt: new Date()
    };

    db.pacientes.push(paciente);
    writeDB(db);

    res.json(paciente);
});

// TRIAGEM - LISTAR PACIENTES AGUARDANDO
app.get("/pacientes-triagem", (req, res) => {
    const db = readDB();
    const fila = db.pacientes.filter(
        p =>
            (p.status === "triagem" || p.status === "aguardando_triagem") &&
            p.nome &&
            p.nome.trim() !== ""
    );
    res.json(fila);
});

// TRIAGEM - CHAMAR PACIENTE
app.put("/chamar-triagem/:id", (req, res) => {
    const db = readDB();
    const id = Number(req.params.id);
    const paciente = db.pacientes.find(p => p.id === id);

    if (!paciente) {
        return res.status(404).json({ erro: "Paciente nao encontrado" });
    }

    paciente.status = "em_triagem";

    const chamada = {
        id: Date.now(),
        paciente: paciente.nome,
        localTipo: "GUICHE",
        localNumero: "01"
    };
    db.tv.chamadaAtual = chamada;
    db.tv.historico.unshift(chamada);
    db.tv.historico = db.tv.historico.slice(0, 6);

    writeDB(db);
    res.json(paciente);
});

// TRIAGEM - SALVAR DADOS
app.post("/triagem", (req, res) => {
    const db = readDB();
    const temp = Number(req.body.temperatura);
    let risco = req.body.risco || "verde";

    if (!Number.isNaN(temp)) {
        if (temp > 39) {
            risco = "vermelho";
        } else if (temp >= 38) {
            risco = "amarelo";
        } else {
            risco = "verde";
        }
    }

    const triagem = {
        id: Date.now(),
        pacienteId: req.body.pacienteId,
        nome: (req.body.nome || "").trim(),
        sintomas: req.body.sintomas || "outros",
        temperatura: Number.isNaN(temp) ? null : temp,
        alergia: req.body.alergia || "Nenhuma",
        risco,
        status: "aguardando_medico"
    };

    db.triagens.push(triagem);

    if (triagem.pacienteId) {
        const pac = db.pacientes.find(p => String(p.id) === String(triagem.pacienteId));
        if (pac) {
            pac.status = "aguardando_medico";
        }
    }

    writeDB(db);
    res.json(triagem);
});

// LISTAR TRIAGENS
app.get("/triagens", (req, res) => {
    const db = readDB();
    res.json(db.triagens);
});

// MEDICO - FILA
app.get("/fila-medico", (req, res) => {
    const db = readDB();
    const fila = db.triagens.filter(t => t.status === "aguardando_medico");
    res.json(fila);
});

// MEDICO - CHAMAR
app.put("/chamar-medico/:id", (req, res) => {
    const db = readDB();
    const id = Number(req.params.id);
    const triagem = db.triagens.find(t => t.id === id);

    if (!triagem) {
        return res.status(404).json({ erro: "Paciente nao encontrado" });
    }

    triagem.status = "em_consulta";

    const chamada = {
        id: Date.now(),
        paciente: triagem.nome,
        localTipo: "CONSULTORIO",
        localNumero: "02"
    };
    db.tv.chamadaAtual = chamada;
    db.tv.historico.unshift(chamada);
    db.tv.historico = db.tv.historico.slice(0, 6);

    writeDB(db);
    res.json(triagem);
});

// CONSULTA
app.post("/consulta", (req, res) => {
    const db = readDB();
    const consulta = {
        id: Date.now(),
        ...req.body,
        createdAt: new Date()
    };

    db.consultas.push(consulta);

    if (req.body.medicacao) {
        const remedio = db.medicamentos.find(
            m => m.nome.toLowerCase() === String(req.body.medicacao).trim().toLowerCase()
        );

        if (remedio) {
            remedio.quantidade = Math.max(0, remedio.quantidade - 1);
        }
    }

    const triagem = db.triagens.find(t => t.nome === req.body.paciente);
    if (triagem) {
        triagem.status = "atendido";
    }

    writeDB(db);
    res.json(consulta);
});

// MEDICACOES
app.get("/medicacoes", (req, res) => {
    const db = readDB();
    res.json(db.consultas);
});

// ESTOQUE - LISTAR (garante que todos tenham id)
app.get("/estoque", (req, res) => {
    const db = readDB();
    let alterou = false;

    db.medicamentos.forEach((m, index) => {
        if (!m.id) {
            m.id = Date.now() + index;
            alterou = true;
        }
    });

    if (alterou) writeDB(db);
    res.json(db.medicamentos);
});

// ESTOQUE - ADICIONAR OU SOMAR SE JÁ EXISTIR
app.post("/estoque", (req, res) => {
    const nome = (req.body.nome || "").trim();
    const quantidade = Number(req.body.quantidade);
    const unidade = req.body.unidade || "unidades";
    const categoria = req.body.categoria || "Geral";

    if (!nome || Number.isNaN(quantidade) || quantidade <= 0) {
        return res.status(400).json({ erro: "Nome e quantidade válida são obrigatórios." });
    }

    const db = readDB();
    const existente = db.medicamentos.find(
        m => m.nome.toLowerCase() === nome.toLowerCase()
    );

    if (existente) {
        existente.quantidade = Number(existente.quantidade || 0) + quantidade;
        if (unidade) existente.unidade = unidade;
        if (categoria) existente.categoria = categoria;
        writeDB(db);
        return res.json({
            mensagem: `Quantidade somada ao medicamento "${existente.nome}".`,
            medicamento: existente
        });
    }

    const novo = {
        id: Date.now(),
        nome,
        quantidade,
        unidade,
        categoria
    };

    db.medicamentos.push(novo);
    writeDB(db);

    res.json({
        mensagem: `Medicação "${novo.nome}" adicionada ao estoque.`,
        medicamento: novo
    });
});

// ESTOQUE - ALTERAR QUANTIDADE (+10 / -1)
app.patch("/estoque/:id", (req, res) => {
    const db = readDB();
    const id = Number(req.params.id);
    const delta = Number(req.body.quantidade);

    const med = db.medicamentos.find(m => Number(m.id) === id);
    if (!med) {
        return res.status(404).json({ erro: "Medicação não encontrada." });
    }

    med.quantidade = Math.max(0, Number(med.quantidade || 0) + delta);
    writeDB(db);

    res.json({ medicamento: med });
});

// ESTOQUE - REMOVER
app.delete("/estoque/:id", (req, res) => {
    const db = readDB();
    const id = Number(req.params.id);

    db.medicamentos = db.medicamentos.filter(m => Number(m.id) !== id);
    writeDB(db);

    res.json({ ok: true });
});

// ALTA - CRIAR
app.post("/alta", (req, res) => {
    const db = readDB();
    const alta = {
        id: Date.now(),
        ...req.body,
        status: "aguardando_liberacao",
        data: new Date()
    };

    db.altas.push(alta);
    writeDB(db);
    res.json(alta);
});

// ALTA - LISTAR
app.get("/alta", (req, res) => {
    const db = readDB();
    res.json(db.altas);
});

// ALTA - LIBERAR / REMOVER
app.delete("/alta/:id", (req, res) => {
    const db = readDB();
    const id = Number(req.params.id);
    db.altas = db.altas.filter(a => a.id !== id);
    writeDB(db);
    res.json({ ok: true });
});

// ATESTADO
app.post("/atestado", (req, res) => {
    const db = readDB();
    const atestado = {
        id: Date.now(),
        ...req.body,
        data: new Date()
    };

    db.atestados.push(atestado);
    writeDB(db);
    res.json(atestado);
});

// TV - CONSULTAR CHAMADA
app.get("/tv/chamada", (req, res) => {
    const db = readDB();
    res.json({
        chamada: db.tv.chamadaAtual,
        historico: db.tv.historico || []
    });
});

// START
app.listen(3000, () => {
    console.log("Hospital pro rodando em http://localhost:3000");
});