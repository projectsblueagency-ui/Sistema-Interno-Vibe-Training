import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Substitua pelos dados do seu projeto gratuito no Firebase Console (Firestore Database)
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCUKzCym-m-fMunkDx0yosId72O31HgrPg ",
  authDomain: "nandos-box.firebaseapp.com",
  projectId: "nandos-box",
  storageBucket: "nandos-box.firebasestorage.app ",
  messagingSenderId: "1019276089806",
  appId: "1:1019276089806:web:67998cad1e4b832629b39f"
};

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;"
}[c]));
const money = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const today = () => new Date().toISOString().slice(0, 10);
const fdate = (d) => d ? d.split("-").reverse().join("/") : "-";
const KEY = "ironbox_v1";

function seed() {
  const t = today();
  const m = t.slice(0, 8);
  return {
    plans: [
      { id: 1, name: "Mensal", price: 119.9, months: 1 },
      { id: 2, name: "Trimestral", price: 329.9, months: 3 },
      { id: 3, name: "Anual", price: 1190, months: 12 }
    ],
    methods: [
      { id: "pix", name: "Pix", on: true },
      { id: "credito", name: "Cartão de crédito", on: true },
      { id: "debito", name: "Cartão de débito", on: true },
      { id: "dinheiro", name: "Dinheiro", on: true },
      { id: "boleto", name: "Boleto", on: false },
      { id: "recorrente", name: "Recorrência (cartão)", on: false }
    ],
    students: [
      { id: 1, name: "Mariana Costa", cpf: "123.456.789-00", birth: "1994-03-12", phone: "(85) 98888-1111", email: "mariana@email.com", plan: 2, status: "ativo", due: m + "28", notes: "" },
      { id: 2, name: "Rafael Lima", cpf: "987.654.321-00", birth: "1989-07-02", phone: "(85) 97777-2222", email: "rafael@email.com", plan: 1, status: "ativo", due: m + "05", notes: "Restrição no joelho direito" },
      { id: 3, name: "Beatriz Souza", cpf: "111.222.333-44", birth: "2001-11-25", phone: "(85) 96666-3333", email: "bia@email.com", plan: 3, status: "inativo", due: m + "15", notes: "" }
    ],
    payments: [
      { id: 1, student: 1, amount: 329.9, method: "pix", date: t, ref: "Trimestral", status: "pago" },
      { id: 2, student: 2, amount: 119.9, method: "dinheiro", date: t, ref: "Mensal", status: "pendente" }
    ],
    checkins: [],
    instrutores: [],
    avaliacoes: [],
    treinos: [],
    aulas: [],
    usuarios: []
  };
}

const COLS = [
  "students",
  "plans",
  "payments",
  "checkins",
  "methods",
  "instrutores",
  "avaliacoes",
  "treinos",
  "aulas",
  "usuarios"
];

let DBON = false;
let db = null;
const synced = {};
let LOCAL = null;
let DB;

try {
  LOCAL = JSON.parse(localStorage.getItem(KEY));
} catch (e) {}

function fill() {
  COLS.forEach((c) => {
    if (!DB[c]) DB[c] = [];
  });
}

function useLocal() {
  DB = LOCAL && LOCAL.students ? LOCAL : seed();
  fill();
}

useLocal();

function hasValidFirebaseConfig() {
  return (
    FIREBASE_CONFIG.apiKey &&
    FIREBASE_CONFIG.projectId &&
    !FIREBASE_CONFIG.apiKey.startsWith("AIzaSyCUKzCym-m-fMunkDx0yosId72O31HgrPg") &&
    !FIREBASE_CONFIG.projectId.startsWith("nandos-box")
  );
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(DB));
  } catch (e) {}

  if (!DBON || !db) return;

  COLS.forEach((c) => {
    const seen = {};
    DB[c].forEach((o) => {
      const id = String(o.id);
      const j = JSON.stringify(o);
      seen[id] = 1;
      if (synced[c + "/" + id] !== j) {
        synced[c + "/" + id] = j;
        setDoc(doc(db, c, id), JSON.parse(j)).catch(() => {});
      }
    });

    Object.keys(synced).forEach((k) => {
      if (k.indexOf(c + "/") === 0 && !seen[k.slice(c.length + 1)]) {
        delete synced[k];
        deleteDoc(doc(db, c, k.slice(c.length + 1))).catch(() => {});
      }
    });
  });
}

function startDb() {
  const initialSeed = seed();
  COLS.forEach((c) => {
    onSnapshot(collection(db, c), (sn) => {
      const arr = sn.docs.map((d) => JSON.parse(JSON.stringify(d.data())));
      arr.forEach((o) => {
        synced[c + "/" + o.id] = JSON.stringify(o);
      });

      if (!arr.length && initialSeed[c] && initialSeed[c].length) {
        initialSeed[c].forEach((item) => {
          setDoc(doc(db, c, String(item.id)), item).catch(() => {});
        });
        return;
      }

      DB[c] = arr;
      try {
        localStorage.setItem(KEY, JSON.stringify(DB));
      } catch (e) {}

      const a = document.activeElement;
      if (S.user && !S.modal && !(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName))) {
        render();
      }
    }, () => {});
  });
}

const S = {
  user: null,
  view: "dash",
  q: "",
  fs: "",
  modal: null,
  err: "",
  confirm: null,
  acc: null
};

const NAV = [
  ["dash", "▦", "Painel"],
  ["alunos", "☺", "Alunos"],
  ["planos", "❖", "Planos"],
  ["pagto", "$", "Pagamentos"],
  ["cobr", "↻", "Cobrança"],
  ["freq", "✓", "Frequência"],
  ["acesso", "⚿", "Acesso"],
  ["aulas", "◷", "Aulas"],
  ["treinos", "≡", "Treinos"],
  ["avaliacoes", "♡", "Avaliações"],
  ["instrutores", "★", "Instrutores"],
  ["rel", "▤", "Relatórios"],
  ["usuarios", "⚙", "Usuários"]
];

const nid = (a) => a.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
const stu = (id) => DB.students.find((s) => s.id == id);
const plan = (id) => DB.plans.find((p) => p.id == id);
const mname = (id) => {
  const m = DB.methods.find((x) => x.id == id);
  return m ? m.name : id;
};

function late(s) {
  return (
    s.status === "ativo" &&
    s.due < today() &&
    !DB.payments.some((p) => p.student == s.id && p.status === "pago" && p.date.slice(0, 7) === today().slice(0, 7))
  );
}

function footer() {
  return '<footer class="ft">Sistema Criado e Desenvolvido por Agency Blue. Todos os direitos reservados</footer>';
}

function render() {
  const r = $("#root");
  if (!S.user) {
    r.innerHTML =
      '<div class="login"><form class="lbox" id="lf"><div class="brand">VIBE <b>TRAINING</b></div><div><h2>Acesso administrativo</h2><div class="hint">Entre para gerenciar alunos, planos e pagamentos.</div></div><label>Usuário<input id="u" autocomplete="username" value="admin"></label><label>Senha<input id="p" type="password" autocomplete="current-password"></label><div class="err" id="le">' +
      esc(S.err) +
      '</div><button class="btn">Entrar</button><div class="hint">Demonstração: usuário <b>admin</b>, senha <b>admin123</b></div></form>' +
      footer() +
      "</div>";
    $("#lf").onsubmit = (e) => {
      e.preventDefault();
      if ($("#u").value.trim() === "admin" && $("#p").value === "admin123") {
        S.user = "Administrador";
        S.err = "";
        render();
      } else {
        S.err = "Usuário ou senha incorretos.";
        $("#le").textContent = S.err;
      }
    };
    return;
  }

  const nav =
    "<nav><div class=\"brand\">VIBE <b>TRAINING</b></div>" +
    NAV.map((n) =>
      '<button class="' +
      (S.view === n[0] ? "on" : "") +
      '" data-v="' +
      n[0] +
      '"><span>' +
      n[1] +
      '</span><span class="lbl" style="display:inline">' +
      n[2] +
      '</span><span class="tb" style="display:none"></span></button>'
    ).join("") +
    '<div class="sp"></div><div class="lbl" style="padding:6px 10px;font-size:12px">' +
    (DBON ? "● Firebase Firestore" : "● Modo local") +
    '</div><button id="out"><span>⏻</span><span class="lbl" style="display:inline">Sair</span></button></nav>';

  r.innerHTML = '<div class="app">' + nav + "<main><div>" + view() + "</div>" + footer() + "</main></div>" + (S.modal ? modal() : "");
  document.querySelectorAll("nav [data-v]").forEach((b) => {
    b.onclick = () => {
      S.view = b.dataset.v;
      S.q = "";
      S.fs = "";
      S.confirm = null;
      render();
    };
  });
  $("#out").onclick = () => {
    S.user = null;
    render();
  };
  bind();
}

function view() {
  return M[S.view]
    ? vGen(S.view)
    : ({
        dash: vDash,
        alunos: vAlunos,
        planos: vPlanos,
        pagto: vPagto,
        freq: vFreq,
        cobr: vCobr,
        acesso: vAcesso,
        rel: vRel
      }[S.view])();
}

function vDash() {
  const m = today().slice(0, 7);
  const ativos = DB.students.filter((s) => s.status === "ativo").length;
  const inad = DB.students.filter(late);
  const rec = DB.payments
    .filter((p) => p.status === "pago" && p.date.slice(0, 7) === m)
    .reduce((a, p) => a + p.amount, 0);
  const ci = DB.checkins.filter((c) => c.date === today()).length;

  return (
    '<div class="top"><div><h1>Painel</h1><div class="mu">' +
    new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) +
    "</div></div></div>" +
    '<div class="grid"><div class="card kpi"><b>' +
    ativos +
    '</b><span>Alunos ativos</span></div><div class="card kpi"><b class="' +
    (inad.length ? "er" : "") +
    '">' +
    inad.length +
    '</b><span>Em atraso</span></div><div class="card kpi"><b>' +
    money(rec) +
    '</b><span>Recebido no mês</span></div><div class="card kpi"><b>' +
    ci +
    "</b><span>Check-ins hoje</span></div></div>" +
    '<div class="card"><h2>Mensalidades em atraso</h2>' +
    (inad.length
      ? inad.map((s) => '<div class="row"><span>' + esc(s.name) + '</span><span class="er">venceu em ' + fdate(s.due) + "</span></div>").join("")
      : '<p class="mu">Nenhum aluno em atraso.</p>') +
    "</div>"
  );
}

function vAlunos() {
  const q = S.q.toLowerCase();
  const list = DB.students.filter(
    (s) =>
      (!q || (s.name + s.cpf + s.phone).toLowerCase().includes(q)) &&
      (!S.fs || s.status === S.fs)
  );

  return (
    '<div class="top"><h1>Alunos</h1><button class="btn" id="new">Novo aluno</button></div><div class="bar"><input id="q" placeholder="Buscar por nome, CPF ou telefone" value="' +
    esc(S.q) +
    '"><select id="fs"><option value="">Todos</option><option value="ativo"' +
    (S.fs === "ativo" ? " selected" : "") +
    '>Ativos</option><option value="inativo"' +
    (S.fs === "inativo" ? " selected" : "") +
    '>Inativos</option></select></div>' +
    '<div class="tw"><table><tr><th>Nome</th><th>Telefone</th><th>Plano</th><th>Vencimento</th><th>Situação</th><th></th></tr>' +
    (list.length
      ? list
          .map((s) => {
            const l = late(s);
            return (
              "<tr><td><b>" +
              esc(s.name) +
              '</b><div class="mu" style="font-size:12px">' +
              esc(s.cpf) +
              ", código " +
              s.id +
              "</div></td><td>" +
              esc(s.phone) +
              "</td><td>" +
              esc(plan(s.plan) ? plan(s.plan).name : "-") +
              "</td><td>" +
              fdate(s.due) +
              '</td><td><span class="tag ' +
              (l ? "er" : s.status === "ativo" ? "ok" : "mu") +
              '">' +
              (l ? "em atraso" : s.status) +
              '</span></td><td class="acts">' +
              (S.confirm === "s" + s.id
                ? '<button class="btn dg sm" data-del="' +
                  s.id +
                  '">Confirmar exclusão</button><button class="btn sec sm" data-cx="1">Cancelar</button>'
                : '<button class="btn sec sm" data-edit="' +
                  s.id +
                  '">Editar</button><button class="btn sec sm" data-ask="s' +
                  s.id +
                  '">Excluir</button>') +
              "</td></tr>"
            );
          })
          .join("")
      : '<tr><td colspan="6" class="mu">Nenhum aluno encontrado. Use "Novo aluno" para cadastrar.</td></tr>') +
    "</table></div>"
  );
}

function vPlanos() {
  return (
    '<div class="top"><h1>Planos</h1><button class="btn" id="newp">Novo plano</button></div><div class="grid">' +
    DB.plans
      .map(
        (p) =>
          '<div class="card"><h2>' +
          esc(p.name) +
          '</h2><div class="kpi"><b>' +
          money(p.price) +
          "</b><span>" +
          p.months +
          (p.months > 1 ? " meses" : " mês") +
          '</span></div><p class="mu">' +
          DB.students.filter((s) => s.plan == p.id && s.status === "ativo").length +
          ' alunos ativos</p><div class="acts">' +
          (S.confirm === "p" + p.id
            ? '<button class="btn dg sm" data-delp="' +
              p.id +
              '">Confirmar</button><button class="btn sec sm" data-cx="1">Cancelar</button>'
            : '<button class="btn sec sm" data-editp="' +
              p.id +
              '">Editar</button><button class="btn sec sm" data-ask="p' +
              p.id +
              '">Excluir</button>') +
          "</div></div>"
      )
      .join("") +
    "</div>"
  );
}

function vPagto() {
  const tot = DB.payments.filter((p) => p.status === "pago").reduce((a, p) => a + p.amount, 0);
  return (
    '<div class="top"><h1>Pagamentos</h1><button class="btn" id="newpg">Registrar pagamento</button></div>' +
    '<div class="card" style="margin-bottom:16px"><h2>Formas de pagamento aceitas</h2><div class="bar" style="margin:10px 0 0">' +
    DB.methods
      .map(
        (m) =>
          '<button class="btn sm ' +
          (m.on ? "" : "sec") +
          '" data-m="' +
          m.id +
          '">' +
          (m.on ? "✓ " : "") +
          esc(m.name) +
          "</button>"
      )
      .join("") +
    "</div></div>" +
    '<div class="tw"><table><tr><th>Data</th><th>Aluno</th><th>Referência</th><th>Forma</th><th>Valor</th><th>Status</th><th></th></tr>' +
    (DB.payments.length
      ? DB.payments
          .slice()
          .reverse()
          .map(
            (p) =>
              "<tr><td>" +
              fdate(p.date) +
              "</td><td>" +
              esc(stu(p.student) ? stu(p.student).name : "Removido") +
              "</td><td>" +
              esc(p.ref) +
              "</td><td>" +
              esc(mname(p.method)) +
              "</td><td>" +
              money(p.amount) +
              '</td><td><span class="tag ' +
              (p.status === "pago" ? "ok" : "wa") +
              '">' +
              p.status +
              "</span></td><td>" +
              (p.status === "pendente"
                ? '<button class="btn sm" data-pay="' + p.id + '">Dar baixa</button>'
                : "") +
              "</td></tr>"
          )
          .join("")
      : '<tr><td colspan="7" class="mu">Nenhum pagamento registrado.</td></tr>') +
    '</table></div><p class="mu">Total recebido: <b>' +
    money(tot) +
    "</b></p>"
  );
}

function vFreq() {
  const td = DB.checkins.filter((c) => c.date === today());
  return (
    '<div class="top"><h1>Frequência</h1></div><div class="card" style="margin-bottom:16px"><h2>Check-in</h2><div class="bar" style="margin:10px 0 0"><select id="cs" style="flex:1"><option value="">Selecione o aluno</option>' +
    DB.students
      .filter((s) => s.status === "ativo")
      .map((s) => '<option value="' + s.id + '">' + esc(s.name) + "</option>")
      .join("") +
    '</select><button class="btn" id="ci">Registrar entrada</button></div><div class="err" id="ce">' +
    esc(S.err) +
    '</div></div><div class="card"><h2>Entradas de hoje</h2>' +
    (td.length
      ? td
          .slice()
          .reverse()
          .map(
            (c) =>
              '<div class="row"><span>' +
              esc(stu(c.student) ? stu(c.student).name : "-") +
              '</span><span class="mu">' +
              c.time +
              "</span></div>"
          )
          .join("")
      : '<p class="mu">Ninguém entrou ainda hoje.</p>') +
    "</div>"
  );
}

const DAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
const XL = { imc: "IMC", vagas: "Vagas livres", reservas: "Reservas" };
const M = {
  instrutores: {
    t: "Instrutores",
    n: "Novo instrutor",
    f: [
      ["name", "Nome", "text"],
      ["spec", "Especialidade", "text"],
      ["phone", "Telefone", "tel"]
    ]
  },
  avaliacoes: {
    t: "Avaliações físicas",
    n: "Nova avaliação",
    f: [
      ["student", "Aluno", "stu"],
      ["date", "Data", "date"],
      ["weight", "Peso (kg)", "number"],
      ["height", "Altura (cm)", "number"],
      ["fat", "Gordura (%)", "number"],
      ["notes", "Observações", "area"]
    ],
    x: ["imc"]
  },
  treinos: {
    t: "Fichas de treino",
    n: "Nova ficha",
    f: [
      ["student", "Aluno", "stu"],
      ["instr", "Instrutor", "ins"],
      ["name", "Nome da ficha", "text"],
      ["items", "Exercícios (um por linha)", "area"]
    ]
  },
  aulas: {
    t: "Aulas e reservas",
    n: "Nova aula",
    f: [
      ["name", "Aula", "text"],
      ["instr", "Instrutor", "ins"],
      ["day", "Dia", "sel:" + DAYS.join(",")],
      ["time", "Horário", "time"],
      ["cap", "Vagas", "number"]
    ],
    x: ["vagas", "reservas"]
  },
  usuarios: {
    t: "Usuários e permissões",
    n: "Novo usuário",
    f: [
      ["name", "Nome", "text"],
      ["login", "Usuário", "text"],
      ["role", "Perfil", "sel:Administrador,Recepção,Financeiro,Instrutor"],
      ["status", "Situação", "sel:ativo,inativo"]
    ]
  }
};

function fval(k, o) {
  const v = o[k];
  if (k === "student") return esc(stu(v) ? stu(v).name : "-");
  if (k === "instr") {
    const i = DB.instrutores.find((x) => x.id == v);
    return esc(i ? i.name : "-");
  }
  if (k === "date") return fdate(v);
  if (k === "items") return (v || "").split("\n").filter(Boolean).length + " exercícios";
  if (k === "imc") return o.weight && o.height ? (o.weight / Math.pow(o.height / 100, 2)).toFixed(1) : "-";
  if (k === "vagas") return Math.max(0, (+o.cap || 0) - (o.res || []).length) + " de " + o.cap;
  if (k === "reservas") return esc((o.res || []).map((id) => (stu(id) ? stu(id).name : "")).filter(Boolean).join(", ") || "-");
  return esc(v);
}

function vGen(k) {
  const m = M[k];
  const rows = DB[k];
  const cols = m.f
    .filter((f) => f[0] !== "notes")
    .map((f) => [f[0], f[1]])
    .concat((m.x || []).map((x) => [x, XL[x]]));

  return (
    '<div class="top"><h1>' +
    m.t +
    '</h1><button class="btn" data-g="' +
    k +
    '">' +
    m.n +
    "</button></div>" +
    (k === "usuarios"
      ? '<div class="card" style="margin-bottom:14px"><b>Acessos por perfil</b><p class="mu" style="margin:6px 0 0">Administrador: tudo. Recepção: alunos, frequência, acesso e aulas. Financeiro: pagamentos, cobrança e relatórios. Instrutor: treinos, avaliações e aulas.</p></div>'
      : "") +
    '<div class="tw"><table><tr>' +
    cols.map((c) => "<th>" + c[1] + "</th>").join("") +
    "<th></th></tr>" +
    (rows.length
      ? rows
          .map((o) => {
            const c = k + o.id;
            return (
              "<tr>" +
              cols.map((x) => "<td>" + fval(x[0], o) + "</td>").join("") +
              '<td class="acts">' +
              (k === "aulas" ? '<button class="btn sm" data-res="' + o.id + '">Reservar</button>' : "") +
              (S.confirm === c
                ? '<button class="btn dg sm" data-delg="' +
                  k +
                  ":" +
                  o.id +
                  '">Confirmar</button><button class="btn sec sm" data-cx="1">Cancelar</button>'
                : '<button class="btn sec sm" data-eg="' +
                  k +
                  ":" +
                  o.id +
                  '">Editar</button><button class="btn sec sm" data-ask="' +
                  c +
                  '">Excluir</button>') +
              "</td></tr>"
            );
          })
          .join("")
      : '<tr><td colspan="' + (cols.length + 1) + '" class="mu">Nada cadastrado ainda. Use "' + m.n + '".</td></tr>') +
    "</table></div>"
  );
}

function vCobr() {
  const m = today().slice(0, 7);
  const rows = DB.students
    .filter((s) => s.status === "ativo")
    .map((s) => {
      const p = plan(s.plan);
      const pg = DB.payments.filter((x) => x.student == s.id && x.date.slice(0, 7) === m);
      const paid = pg.some((x) => x.status === "pago");
      const pend = pg.some((x) => x.status === "pendente");
      const st = paid ? ["pago", "ok"] : pend ? ["cobrança gerada", "wa"] : late(s) ? ["em atraso", "er"] : ["a cobrar", "mu"];
      const wa =
        "https://wa.me/55" +
        s.phone.replace(/\D/g, "") +
        "?text=" +
        encodeURIComponent("Olá, " + s.name.split(" ")[0] + "! Sua mensalidade de " + money(p ? p.price : 0) + " vence em " + fdate(s.due) + ".");

      return (
        "<tr><td>" +
        esc(s.name) +
        "</td><td>" +
        esc(p ? p.name : "-") +
        "</td><td>" +
        money(p ? p.price : 0) +
        "</td><td>" +
        fdate(s.due) +
        '</td><td><span class="tag ' +
        st[1] +
        '">' +
        st[0] +
        '</span></td><td class="acts">' +
        (paid ? "" : (pend ? "" : '<button class="btn sm" data-cob="' + s.id + '">Gerar cobrança</button>') + '<a class="btn sec sm" target="_blank" rel="noopener" href="' + wa + '" style="text-decoration:none">Lembrar no WhatsApp</a>') +
        "</td></tr>"
      );
    })
    .join("");

  return (
    '<div class="top"><h1>Cobrança</h1></div><p class="mu">Gere a cobrança do mês e envie o lembrete ao aluno pelo WhatsApp.</p><div class="tw"><table><tr><th>Aluno</th><th>Plano</th><th>Valor</th><th>Vencimento</th><th>Situação</th><th></th></tr>' +
    (rows || '<tr><td colspan="6" class="mu">Nenhum aluno ativo.</td></tr>') +
    "</table></div>"
  );
}

function vAcesso() {
  const r = S.acc;
  return (
    '<div class="top"><h1>Controle de acesso</h1></div><div class="card" style="margin-bottom:16px"><h2>Validar entrada</h2><div class="bar" style="margin:10px 0 0"><input id="ac" placeholder="Código do aluno ou CPF" inputmode="numeric"><button class="btn" id="av">Validar</button></div></div>' +
    (r
      ? '<div class="card"><h2 class="' +
        (r.ok ? "ok" : "er") +
        '">' +
        (r.ok ? "Acesso liberado" : "Acesso bloqueado") +
        "</h2><p>" +
        esc(r.msg) +
        "</p></div>"
      : "") +
    '<p class="mu">O código de cada aluno aparece abaixo do nome na lista de alunos. A leitura por QR code ou catraca depende de equipamento próprio.</p>'
  );
}

function vRel() {
  const ms = [];
  const days = [];
  let i;
  let d;

  for (i = 5; i >= 0; i--) {
    d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    ms.push(d.toISOString().slice(0, 7));
  }

  for (i = 6; i >= 0; i--) {
    days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
  }

  const rev = ms.map((m) =>
    DB.payments.filter((p) => p.status === "pago" && p.date.slice(0, 7) === m).reduce((a, p) => a + p.amount, 0)
  );
  const fr = days.map((x) => DB.checkins.filter((c) => c.date === x).length);
  const mr = Math.max.apply(null, rev);
  const mf = Math.max.apply(null, fr);
  const inad = DB.students.filter(late);

  const bar = (l, val, max, txt) =>
    '<div class="row"><span style="min-width:64px">' +
    l +
    '</span><div style="flex:1;align-self:center;background:var(--bd);height:10px;border-radius:5px"><div style="width:' +
    (max ? (val / max) * 100 : 0) +
    '%;background:var(--ac);height:10px;border-radius:5px"></div></div><span>' +
    txt +
    "</span></div>";

  return (
    '<div class="top"><h1>Relatórios</h1><div class="acts"><button class="btn sec" data-csv="a">Baixar alunos (CSV)</button><button class="btn sec" data-csv="p">Baixar pagamentos (CSV)</button><button class="btn sec" data-csv="i">Baixar instrutores (CSV)</button></div></div><div class="err" id="cm"></div><div class="card" style="margin-bottom:14px"><h2>Receita dos últimos 6 meses</h2>' +
    ms.map((m, j) => bar(m.slice(5) + "/" + m.slice(2, 4), rev[j], mr, money(rev[j]))).join("") +
    '</div><div class="card" style="margin-bottom:14px"><h2>Entradas nos últimos 7 dias</h2>' +
    days.map((x, j) => bar(x.slice(8) + "/" + x.slice(5, 7), fr[j], mf, fr[j])).join("") +
    '</div><div class="grid"><div class="card"><h2>Alunos ativos por plano</h2>' +
    (DB.plans
      .map(
        (p) =>
          '<div class="row"><span>' +
          esc(p.name) +
          "</span><b>" +
          DB.students.filter((s) => s.plan == p.id && s.status === "ativo").length +
          "</b></div>"
      )
      .join("") || '<p class="mu">Sem planos.</p>') +
    '</div><div class="card"><h2>Inadimplência</h2><div class="kpi"><b class="' +
    (inad.length ? "er" : "") +
    '">' +
    inad.length +
    "</b><span>alunos em atraso</span></div></div></div>"
  );
}

function csv(name, rows) {
  const t = rows
    .map((r) => r.map((c) => '"' + String(c == null ? "" : c).replace(/"/g, '""') + '"').join(";"))
    .join("\n");
  const blob = new Blob(["\ufeff" + t], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function modal() {
  const m = S.modal;
  let h = "";

  if (m.t === "s") {
    const s = m.d || {
      name: "",
      cpf: "",
      birth: "",
      phone: "",
      email: "",
      plan: DB.plans[0] ? DB.plans[0].id : "",
      status: "ativo",
      due: today(),
      notes: ""
    };
    h =
      "<h2>" +
      (m.d ? "Editar aluno" : "Novo aluno") +
      '</h2><label>Nome completo<input id="f_name" value="' +
      esc(s.name) +
      '"></label><div class="f2"><label>CPF<input id="f_cpf" value="' +
      esc(s.cpf) +
      '" inputmode="numeric"></label><label>Nascimento<input id="f_birth" type="date" value="' +
      s.birth +
      '"></label><label>Telefone<input id="f_phone" value="' +
      esc(s.phone) +
      '" inputmode="tel"></label><label>E-mail<input id="f_email" type="email" value="' +
      esc(s.email) +
      '"></label><label>Plano<select id="f_plan">' +
      DB.plans
        .map(
          (p) =>
            '<option value="' +
            p.id +
            '"' +
            (p.id == s.plan ? " selected" : "") +
            ">" +
            esc(p.name) +
            " · " +
            money(p.price) +
            "</option>"
        )
        .join("") +
      '</select></label><label>Próximo vencimento<input id="f_due" type="date" value="' +
      s.due +
      '"></label></div><label>Situação<select id="f_status"><option value="ativo"' +
      (s.status === "ativo" ? " selected" : "") +
      '>Ativo</option><option value="inativo"' +
      (s.status === "inativo" ? " selected" : "") +
      '>Inativo</option></select></label><label>Observações de saúde<textarea id="f_notes" rows="2">' +
      esc(s.notes) +
      "</textarea></label>";
  }

  if (m.t === "p") {
    const p = m.d || { name: "", price: "", months: 1 };
    h =
      "<h2>" +
      (m.d ? "Editar plano" : "Novo plano") +
      '</h2><label>Nome do plano<input id="f_name" value="' +
      esc(p.name) +
      '"></label><div class="f2"><label>Valor (R$)<input id="f_price" type="number" step="0.01" min="0" value="' +
      p.price +
      '"></label><label>Duração (meses)<input id="f_months" type="number" min="1" value="' +
      p.months +
      '"></label></div>';
  }

  if (m.t === "pg") {
    h =
      '<h2>Registrar pagamento</h2><label>Aluno<select id="f_st">' +
      DB.students.map((s) => '<option value="' + s.id + '">' + esc(s.name) + "</option>").join("") +
      '</select></label><div class="f2"><label>Valor (R$)<input id="f_amt" type="number" step="0.01" min="0"></label><label>Forma de pagamento<select id="f_met">' +
      DB.methods
        .filter((x) => x.on)
        .map((x) => '<option value="' + x.id + '">' + esc(x.name) + "</option>")
        .join("") +
      '</select></label></div><label>Referência<input id="f_ref" placeholder="Ex.: Mensalidade de dezembro"></label><label>Situação<select id="f_stt"><option value="pago">Pago</option><option value="pendente">Pendente</option></select></label>';
  }

  if (m.t === "g") {
    const gm = M[m.k];
    const o = m.d || {};
    h =
      "<h2>" +
      gm.t +
      "</h2>" +
      gm.f
        .map((f) => {
          const id = "g_" + f[0];
          const val = o[f[0]] == null ? (f[2] === "date" ? today() : "") : o[f[0]];
          let inp;
          const ty = f[2];
          if (ty === "area") {
            inp = '<textarea id="' + id + '" rows="4">' + esc(val) + "</textarea>";
          } else if (ty === "stu" || ty === "ins" || ty.indexOf("sel:") === 0) {
            const op = ty === "stu" ? DB.students : ty === "ins" ? DB.instrutores : null;
            const ls = op
              ? op.map((x) => [x.id, x.name])
              : ty.slice(4).split(",").map((x) => [x, x]);
            inp =
              '<select id="' +
              id +
              '">' +
              ls
                .map(
                  (q) =>
                    '<option value="' +
                    esc(q[0]) +
                    '"' +
                    (q[0] == val ? " selected" : "") +
                    ">" +
                    esc(q[1]) +
                    "</option>"
                )
                .join("") +
              "</select>";
          } else {
            inp =
              '<input id="' +
              id +
              '" type="' +
              ty +
              '" value="' +
              esc(val) +
              '"' +
              (ty === "number" ? ' step="0.1" min="0"' : "") +
              ">";
          }
          return "<label>" + f[1] + inp + "</label>";
        })
        .join("");
  }

  if (m.t === "r") {
    h =
      '<h2>Reservar vaga</h2><label>Aluno<select id="r_st">' +
      DB.students
        .filter((s) => s.status === "ativo")
        .map((s) => '<option value="' + s.id + '">' + esc(s.name) + "</option>")
        .join("") +
      "</select></label>";
  }

  return (
    '<div class="ov"><form class="md" id="mf">' +
    h +
    '<div class="err" id="me">' +
    esc(S.err) +
    '</div><div class="acts"><button type="button" class="btn sec" id="mc">Cancelar</button><button class="btn">Salvar</button></div></form></div>'
  );
}

const v = (id) => $("#" + id).value;

function bind() {
  const on = (sel, fn) => document.querySelectorAll(sel).forEach(fn);
  const o = (id, fn) => {
    const e = $("#" + id);
    if (e) e.onclick = fn;
  };

  o("new", () => {
    S.modal = { t: "s" };
    S.err = "";
    render();
  });

  o("newp", () => {
    S.modal = { t: "p" };
    S.err = "";
    render();
  });

  o("newpg", () => {
    if (!DB.students.length) return;
    S.modal = { t: "pg" };
    S.err = "";
    render();
  });

  on("[data-edit]", (b) => {
    b.onclick = () => {
      S.modal = { t: "s", d: stu(b.dataset.edit) };
      S.err = "";
      render();
    };
  });

  on("[data-editp]", (b) => {
    b.onclick = () => {
      S.modal = { t: "p", d: plan(b.dataset.editp) };
      S.err = "";
      render();
    };
  });

  on("[data-ask]", (b) => {
    b.onclick = () => {
      S.confirm = b.dataset.ask;
      render();
    };
  });

  on("[data-cx]", (b) => {
    b.onclick = () => {
      S.confirm = null;
      render();
    };
  });

  on("[data-del]", (b) => {
    b.onclick = () => {
      DB.students = DB.students.filter((s) => s.id != b.dataset.del);
      S.confirm = null;
      save();
      render();
    };
  });

  on("[data-delp]", (b) => {
    b.onclick = () => {
      DB.plans = DB.plans.filter((p) => p.id != b.dataset.delp);
      S.confirm = null;
      save();
      render();
    };
  });

  on("[data-m]", (b) => {
    b.onclick = () => {
      const m = DB.methods.find((x) => x.id === b.dataset.m);
      if (m) {
        m.on = !m.on;
        save();
        render();
      }
    };
  });

  on("[data-pay]", (b) => {
    b.onclick = () => {
      const p = DB.payments.find((x) => x.id == b.dataset.pay);
      if (p) {
        p.status = "pago";
        save();
        render();
      }
    };
  });

  on("[data-g]", (b) => {
    b.onclick = () => {
      S.modal = { t: "g", k: b.dataset.g };
      S.err = "";
      render();
    };
  });

  on("[data-eg]", (b) => {
    b.onclick = () => {
      const a = b.dataset.eg.split(":");
      S.modal = { t: "g", k: a[0], d: DB[a[0]].find((x) => x.id == a[1]) };
      S.err = "";
      render();
    };
  });

  on("[data-delg]", (b) => {
    b.onclick = () => {
      const a = b.dataset.delg.split(":");
      DB[a[0]] = DB[a[0]].filter((x) => x.id != a[1]);
      S.confirm = null;
      save();
      render();
    };
  });

  on("[data-res]", (b) => {
    b.onclick = () => {
      S.modal = { t: "r", id: b.dataset.res };
      S.err = "";
      render();
    };
  });

  on("[data-cob]", (b) => {
    b.onclick = () => {
      const s = stu(b.dataset.cob);
      const p = plan(s.plan);
      const mt = DB.methods.find((x) => x.on);
      DB.payments.push({
        id: nid(DB.payments),
        student: s.id,
        amount: p ? p.price : 0,
        method: mt ? mt.id : "pix",
        date: today(),
        ref: "Mensalidade " + today().slice(0, 7),
        status: "pendente"
      });
      save();
      render();
    };
  });

  on("[data-csv]", (b) => {
    b.onclick = () => {
      if (b.dataset.csv === "a") {
        csv(
          "alunos.csv",
          [["Nome", "CPF", "Telefone", "E-mail", "Plano", "Situação", "Vencimento"]].concat(
            DB.students.map((s) => [
              s.name,
              s.cpf,
              s.phone,
              s.email,
              plan(s.plan) ? plan(s.plan).name : "",
              s.status,
              s.due
            ])
          )
        );
      } else if (b.dataset.csv === "p") {
        csv(
          "pagamentos.csv",
          [["Data", "Aluno", "Referência", "Forma", "Valor", "Status"]].concat(
            DB.payments.map((p) => [
              p.date,
              stu(p.student) ? stu(p.student).name : "",
              p.ref,
              mname(p.method),
              p.amount,
              p.status
            ])
          )
        );
      } else if (b.dataset.csv === "i") {
        csv(
          "instrutores.csv",
          [["Nome", "Especialidade", "Telefone"]].concat(
            DB.instrutores.map((i) => [i.name, i.spec, i.phone])
          )
        );
      }
    };
  });

  o("av", () => {
    const c = $("#ac").value.trim();
    const dg = c.replace(/\D/g, "");
    const s = DB.students.find(
      (x) => String(x.id) === c || (dg.length >= 11 && x.cpf.replace(/\D/g, "") === dg)
    );

    if (!s) {
      S.acc = { ok: false, msg: "Aluno não encontrado. Confira o código ou o CPF." };
    } else if (s.status !== "ativo") {
      S.acc = { ok: false, msg: s.name + " está com a matrícula inativa." };
    } else if (late(s)) {
      S.acc = { ok: false, msg: s.name + " está com mensalidade em atraso desde " + fdate(s.due) + "." };
    } else {
      S.acc = { ok: true, msg: s.name + " pode entrar. Entrada registrada." };
      DB.checkins.push({
        id: Date.now(),
        student: s.id,
        date: today(),
        time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      });
      save();
    }
    render();
  });

  const q = $("#q");
  if (q) {
    q.oninput = () => {
      S.q = q.value;
      const p = q.selectionStart;
      render();
      const n = $("#q");
      if (n) {
        n.focus();
        n.setSelectionRange(p, p);
      }
    };
  }

  const fs = $("#fs");
  if (fs) {
    fs.onchange = () => {
      S.fs = fs.value;
      render();
    };
  }

  o("ci", () => {
    const id = $("#cs").value;
    if (!id) {
      S.err = "Selecione um aluno para registrar a entrada.";
      $("#ce").textContent = S.err;
      return;
    }
    S.err = "";
    DB.checkins.push({
      id: Date.now(),
      student: +id,
      date: today(),
      time: new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    });
    save();
    render();
  });

  o("mc", () => {
    S.modal = null;
    render();
  });

  const mf = $("#mf");
  if (mf) {
    mf.onsubmit = (e) => {
      e.preventDefault();
      const t = S.modal.t;
      const d = S.modal.d;
      const fail = (x) => {
        S.err = x;
        $("#me").textContent = x;
      };

      if (t === "s") {
        if (!v("f_name").trim()) return fail("Informe o nome do aluno.");
        const o2 = {
          name: v("f_name").trim(),
          cpf: v("f_cpf"),
          birth: v("f_birth"),
          phone: v("f_phone"),
          email: v("f_email"),
          plan: +v("f_plan"),
          status: v("f_status"),
          due: v("f_due"),
          notes: v("f_notes")
        };
        if (d) Object.assign(d, o2);
        else {
          o2.id = nid(DB.students);
          DB.students.push(o2);
        }
      }

      if (t === "p") {
        if (!v("f_name").trim() || !(+v("f_price") > 0)) {
          return fail("Informe o nome e um valor maior que zero.");
        }
        const o3 = {
          name: v("f_name").trim(),
          price: +v("f_price"),
          months: +v("f_months") || 1
        };
        if (d) Object.assign(d, o3);
        else {
          o3.id = nid(DB.plans);
          DB.plans.push(o3);
        }
      }

      if (t === "pg") {
        if (!(+v("f_amt") > 0)) return fail("Informe o valor pago.");
        DB.payments.push({
          id: nid(DB.payments),
          student: +v("f_st"),
          amount: +v("f_amt"),
          method: v("f_met"),
          date: today(),
          ref: v("f_ref") || "Mensalidade",
          status: v("f_stt")
        });
      }

      if (t === "g") {
        const gm = M[S.modal.k];
        const o4 = {};
        for (let i = 0; i < gm.f.length; i++) {
          const f = gm.f[i];
          let val = v("g_" + f[0]);
          if (f[2] === "number") val = +val;
          if (f[2] === "stu" || f[2] === "ins") {
            val = +val;
            if (!val) return fail("Cadastre antes o aluno ou instrutor necessário e selecione-o.");
          }
          o4[f[0]] = val;
        }
        if (gm.f[0][2] === "text" && !String(o4[gm.f[0][0]]).trim()) {
          return fail("Preencha o nome.");
        }
        if (d) Object.assign(d, o4);
        else {
          o4.id = nid(DB[S.modal.k]);
          if (S.modal.k === "aulas") o4.res = [];
          DB[S.modal.k].push(o4);
        }
      }

      if (t === "r") {
        const a = DB.aulas.find((x) => x.id == S.modal.id);
        const sid = +v("r_st");
        if (!sid) return fail("Selecione um aluno.");
        a.res = a.res || [];
        if (a.res.includes(sid)) return fail("Este aluno já tem vaga nesta aula.");
        if (a.res.length >= a.cap) return fail("Aula lotada.");
        a.res.push(sid);
      }

      S.modal = null;
      S.err = "";
      save();
      render();
    };
  }
}

render();

if (hasValidFirebaseConfig()) {
  try {
    const app = initializeApp(FIREBASE_CONFIG);
    db = getFirestore(app);
    DBON = true;
    startDb();
    render();
  } catch (e) {
    useLocal();
    render();
  }
}