const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

app.use(express.static(path.join(__dirname, "../front-end")));


const DB_FILE = path.join(__dirname, "db.json");


function readDB() {

    if (!fs.existsSync(DB_FILE)) {

        return {
            usuarios: [
                {
                    usuario: "triagem",
                    senha: "123",
                    tipo: "triagem"
                },
                {
                    usuario: "medico",
                    senha: "123",
                    tipo: "medico"
                },
                {
                    usuario: "atendimento",
                    senha: "123",
                    tipo: "atendimento"
                },
                {
                    usuario: "alta",
                    senha: "123",
                    tipo: "alta"
                }
            ],

            pacientes: [],
            triagens: [],
            consultas: [],

            medicamentos: [
                {
                    nome: "Paracetamol",
                    quantidade: 50
                },
                {
                    nome: "Dipirona",
                    quantidade: 40
                },
                {
                    nome: "Ibuprofeno",
                    quantidade: 30
                },
                {
                    nome: "Amoxicilina",
                    quantidade: 20
                }
            ],

            altas: [],
            atestados: []
        };
    }


    const db = JSON.parse(fs.readFileSync(DB_FILE));


    db.usuarios = db.usuarios || [];
    db.pacientes = db.pacientes || [];
    db.triagens = db.triagens || [];
    db.consultas = db.consultas || [];
    db.medicamentos = db.medicamentos || [];
    db.altas = db.altas || [];
    db.atestados = db.atestados || [];


    return db;
}



function writeDB(data) {

    fs.writeFileSync(
        DB_FILE,
        JSON.stringify(data, null, 2)
    );

}



// LOGIN

app.post("/login", (req,res)=>{

    const db = readDB();

    const usuario = db.usuarios.find(
        u =>
        u.usuario === req.body.usuario &&
        u.senha === req.body.senha
    );


    if(!usuario){

        return res.status(401).json({
            erro:"Login inválido"
        });

    }


    res.json(usuario);

});




// ==========================
// ATENDIMENTO
// ==========================


app.post("/atendimento",(req,res)=>{


    const db = readDB();


    const paciente = {

        id: Date.now(),

        nome:req.body.nome,

        cpf:req.body.cpf,

        tipo:req.body.tipo,


        status:"aguardando_triagem",

        data:new Date()

    };


    db.pacientes.push(paciente);


    writeDB(db);


    res.json(paciente);


});




// LISTAR PACIENTES PARA TRIAGEM

app.get("/pacientes-triagem",(req,res)=>{


    const db = readDB();


    const lista = db.pacientes.filter(
        p => p.status === "aguardando_triagem"
    );


    res.json(lista);


});




// ENVIAR PACIENTE PARA TRIAGEM

app.put("/chamar-triagem/:id",(req,res)=>{


    const db = readDB();


    const paciente = db.pacientes.find(
        p => p.id == req.params.id
    );


    if(paciente){

        paciente.status="em_triagem";

    }


    writeDB(db);


    res.json(paciente);


});





// SALVAR TRIAGEM


app.post("/triagem",(req,res)=>{


    const db = readDB();


    let risco="verde";


    if(req.body.temperatura >= 39){

        risco="vermelho";

    }

    else if(req.body.temperatura >=38){

        risco="amarelo";

    }



    const triagem={


        id:Date.now(),

        pacienteId:req.body.pacienteId,

        nome:req.body.nome,

        sintomas:req.body.sintomas,

        temperatura:req.body.temperatura,

        alergia:req.body.alergia,

        risco:risco,


        status:"aguardando_medico",

        data:new Date()


    };


    db.triagens.push(triagem);



    const paciente=db.pacientes.find(
        p=>p.id==req.body.pacienteId
    );


    if(paciente){

        paciente.status="aguardando_medico";

    }



    writeDB(db);



    res.json(triagem);


});





// LISTAR MÉDICO


app.get("/fila-medico",(req,res)=>{


    const db=readDB();


    const lista=db.triagens.filter(

        t=>t.status==="aguardando_medico"

    );


    res.json(lista);


});





// ATENDER PACIENTE MÉDICO


app.put("/chamar-medico/:id",(req,res)=>{


    const db=readDB();


    const paciente=db.triagens.find(

        t=>t.id==req.params.id

    );


    if(paciente){

        paciente.status="em_consulta";

    }


    writeDB(db);


    res.json(paciente);


});






// CONSULTA MÉDICA


app.post("/consulta",(req,res)=>{


    const db=readDB();



    const consulta={


        id:Date.now(),

        paciente:req.body.paciente,

        diagnostico:req.body.diagnostico,

        medicacao:req.body.medicacao,

        obs:req.body.obs,

        data:new Date()


    };



    db.consultas.push(consulta);





    // BAIXA ESTOQUE


    if(req.body.medicacao){


        const remedio=db.medicamentos.find(

            m=>

            m.nome.toLowerCase() ===
            req.body.medicacao.toLowerCase()

        );


        if(remedio){

            remedio.quantidade =
            Math.max(remedio.quantidade-1,0);

        }

    }




    const triagem=db.triagens.find(

        t=>t.nome===req.body.paciente

    );


    if(triagem){

        triagem.status="atendido";

    }



    writeDB(db);


    res.json(consulta);


});







// ESTOQUE


app.get("/estoque",(req,res)=>{


    const db=readDB();

    res.json(db.medicamentos);


});







// ALTA


app.post("/alta",(req,res)=>{


    const db=readDB();



    const alta={


        id:Date.now(),

        paciente:req.body.paciente,

        diagnostico:req.body.diagnostico,

        observacao:req.body.observacao,


        status:"aguardando_liberacao",


        data:new Date()

    };



    db.altas.push(alta);



    writeDB(db);


    res.json(alta);


});







// LISTAR ALTAS


app.get("/alta",(req,res)=>{


    const db=readDB();


    res.json(db.altas);


});






// LIBERAR PACIENTE DA ALTA


app.delete("/alta/:id",(req,res)=>{


    const db=readDB();



    db.altas =
    db.altas.filter(
        a=>a.id != req.params.id
    );



    writeDB(db);



    res.json({
        mensagem:"Paciente liberado"
    });


});





// ATESTADO


app.post("/atestado",(req,res)=>{


    const db=readDB();


    const atestado={

        id:Date.now(),

        ...req.body,

        data:new Date()

    };


    db.atestados.push(atestado);


    writeDB(db);


    res.json(atestado);


});





module.exports=app;
