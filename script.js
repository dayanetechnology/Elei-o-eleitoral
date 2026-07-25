// ============================================================
// SCRIPT.JS — Sistema de Votação Eleição Brasil 2026
// HTML + CSS + JS puro — sem frameworks
// OTIMIZADO: cache DOM, debounce, sem re-renders desnecessários
// Múltiplos votos ilimitados + compartilhamento + cronômetro
// ============================================================

// ===== CONFIGURAÇÃO =====
const DURACAO_MINUTOS = 30; // ALTERE AQUI o tempo da eleição em minutos
const DURACAO_SEGUNDOS = DURACAO_MINUTOS * 60;

const CANDIDATOS = {
  joao:   { nome: "João Silva",   partido: "Partido Renovação" },
  maria:  { nome: "Maria Costa",  partido: "Partido União" },
  pedro:  { nome: "Pedro Alves",  partido: "Partido Futuro" },
  ana:    { nome: "Ana Lima",     partido: "Partido Brasil" },
  carlos: { nome: "Carlos Souza", partido: "Partido Esperança" },
};

const CANDIDATO_IDS = ["joao", "maria", "pedro", "ana", "carlos"];

// ===== CHAVES DO LOCALSTORAGE =====
const KEY_VOTOS = "eleicao_votos";
const KEY_FIM = "eleicao_fim";
const KEY_ENCERRADA = "eleicao_encerrada";
const KEY_HISTORICO = "eleicao_historico";

// ===== ESTADO GLOBAL =====
let votando = false;
let encerramentoTocado = false;
let timerInterval = null;
let _cachedVotos = null;       // Cache dos votos em memória
let _lastVotosStr = null;      // Última string JSON para evitar re-render

// ===== CACHE DE ELEMENTOS DOM (inicializado no init) =====
const DOM = {};

function cacheDom() {
  // Elementos estáticos
  DOM.totalVotosHero = document.getElementById("total-votos-hero");
  DOM.liderTexto = document.getElementById("lider-texto");
  DOM.historicoLista = document.getElementById("historico-lista");

  // Cronômetros
  DOM.cronTempo = document.getElementById("cronometro-tempo");
  DOM.cronGrande = document.getElementById("cronometro-grande");
  DOM.cronHeader = document.getElementById("cronometro-header");
  DOM.cronHeaderTempo = document.getElementById("cronometro-header-tempo");
  DOM.cronHeaderIcon = document.getElementById("cronometro-icon");
  DOM.cronResultado = document.getElementById("cronometro-resultado");
  DOM.cronResultadoTempo = document.getElementById("cronometro-resultado-tempo");

  // Hero
  DOM.heroTitle = document.getElementById("hero-title");
  DOM.heroSubtitle = document.getElementById("hero-subtitle");
  DOM.bannerEncerrada = document.getElementById("banner-encerrada");
  DOM.btnVotarAgora = document.getElementById("btn-votar-agora");

  // Candidatos
  DOM.candidatos = {};
  for (var i = 0; i < CANDIDATO_IDS.length; i++) {
    var id = CANDIDATO_IDS[i];
    DOM.candidatos[id] = {
      card: document.getElementById("card-" + id),
      btn: document.getElementById("btn-" + id),
      badge: document.getElementById("badge-" + id),
      lock: document.getElementById("lock-" + id),
    };
  }

  // Barras de resultado
  DOM.barras = {};
  for (var j = 0; j < CANDIDATO_IDS.length; j++) {
    var cid = CANDIDATO_IDS[j];
    DOM.barras[cid] = {
      fill: document.getElementById("barra-fill-" + cid),
      votos: document.getElementById("votos-" + cid),
      liderTag: document.getElementById("lider-tag-" + cid),
    };
  }

  // Resultado
  DOM.resHeader = document.querySelector(".resultado-header");
  DOM.resTitulo = document.getElementById("resultado-titulo");
  DOM.resSubtitulo = document.getElementById("resultado-subtitulo");
  DOM.btnEncerrar = document.getElementById("btn-encerrar");
  DOM.bannerAlerta = document.getElementById("banner-alerta");
}

// ===== HELPERS DE LOCALSTORAGE =====

function getVotos() {
  if (_cachedVotos !== null) return _cachedVotos;
  try {
    var raw = localStorage.getItem(KEY_VOTOS);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        _cachedVotos = parsed;
        return _cachedVotos;
      }
    }
  } catch (e) { /* ignore */ }
  _cachedVotos = {};
  return _cachedVotos;
}

function saveVotos(votos) {
  _cachedVotos = votos;
  _lastVotosStr = null;
  localStorage.setItem(KEY_VOTOS, JSON.stringify(votos));
}

function initializeVotos() {
  var votos = getVotos();
  var changed = false;
  for (var i = 0; i < CANDIDATO_IDS.length; i++) {
    if (votos[CANDIDATO_IDS[i]] === undefined) {
      votos[CANDIDATO_IDS[i]] = 0;
      changed = true;
    }
  }
  if (changed) saveVotos(votos);
  return votos;
}

function invalidateCache() {
  _cachedVotos = null;
}

function eleicaoEstaEncerrada() {
  return localStorage.getItem(KEY_ENCERRADA) === "sim";
}

// ===== SOM DA URNA =====

let audioCtx = null;
let audioUrna = null;
let audioUrnaReady = false;

function initAudioUrna() {
  try {
    audioUrna = new Audio("urna_som.wav");
    audioUrna.volume = 0.8;
    audioUrna.addEventListener("canplaythrough", function () {
      audioUrnaReady = true;
    }, { once: true });
    audioUrna.preload = "auto";
    // Tenta carregar silenciosamente
    audioUrna.load();
  } catch (e) {
    audioUrnaReady = false;
  }
}

function tocarSomUrna() {
  if (audioUrnaReady && audioUrna) {
    audioUrna.currentTime = 0;
    audioUrna.play().catch(function () { gerarBeep(); });
  } else {
    gerarBeep();
  }
}

function gerarBeep() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    var now = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(1000, now);
    osc.frequency.exponentialRampToValueAtTime(500, now + 0.5);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc.start(now);
    osc.stop(now + 0.5);
  } catch (e) { /* silencioso */ }
}

function tocarSomEncerramento() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    var now = audioCtx.currentTime;
    for (var i = 0; i < 3; i++) {
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      var startTime = now + i * 0.3;
      osc.frequency.setValueAtTime(600, startTime);
      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.2);
      osc.start(startTime);
      osc.stop(startTime + 0.25);
    }
  } catch (e) { /* silencioso */ }
}

// ===== TOAST NOTIFICATIONS =====

var _toastContainer = null;

function _getToastContainer() {
  if (_toastContainer) return _toastContainer;
  _toastContainer = document.createElement("div");
  _toastContainer.id = "toast-container";
  _toastContainer.className = "toast-container";
  document.body.appendChild(_toastContainer);
  return _toastContainer;
}

function mostrarToast(mensagem, tipo) {
  var container = _getToastContainer();
  var toast = document.createElement("div");
  toast.className = "toast " + tipo;
  toast.textContent = mensagem;
  container.appendChild(toast);

  setTimeout(function () {
    toast.classList.add("saindo");
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3000);
}

// ===== FORMATAR TEMPO =====

function formatarTempo(segundos) {
  var h = Math.floor(segundos / 3600);
  var m = Math.floor((segundos % 3600) / 60);
  var s = segundos % 60;
  if (h > 0) return h + ":" + padZero(m) + ":" + padZero(s);
  return padZero(m) + ":" + padZero(s);
}

function padZero(n) {
  return n < 10 ? "0" + n : "" + n;
}

// ===== COMPARTILHAR =====

function compartilharLink() {
  var url = window.location.href;
  var texto = "Vem votar na Eleição Brasil 2026! Escolha seu candidato favorito: ";

  if (navigator.share) {
    navigator.share({ title: "Eleição Brasil 2026", text: texto, url: url })
      .catch(function () { /* cancelou */ });
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(function () {
      mostrarToast("Link copiado! Compartilhe com seus amigos.", "sucesso");
    }).catch(function () {
      prompt("Copie o link abaixo para compartilhar:", url);
    });
  } else {
    prompt("Copie o link abaixo para compartilhar:", url);
  }
}

// ===== ATUALIZAR UI (otimizado: compara antes de re-renderizar) =====

function atualizarResultados() {
  var votos = getVotos();
  var votosStr = JSON.stringify(votos);
  var encerrada = eleicaoEstaEncerrada();
  var estado = votosStr + "|" + encerrada;

  // Evita re-render se nada mudou
  if (_lastVotosStr === estado) return;
  _lastVotosStr = estado;

  // Calcula totais
  var total = 0;
  var maior = 0;
  var lider = "";
  for (var i = 0; i < CANDIDATO_IDS.length; i++) {
    var qtd = votos[CANDIDATO_IDS[i]] || 0;
    total += qtd;
    if (qtd > maior) { maior = qtd; lider = CANDIDATO_IDS[i]; }
  }

  // Atualiza total no hero
  if (DOM.totalVotosHero) DOM.totalVotosHero.textContent = total;

  // Atualiza barras
  for (var j = 0; j < CANDIDATO_IDS.length; j++) {
    var cid = CANDIDATO_IDS[j];
    var qtdC = votos[cid] || 0;
    var pct = total > 0 ? (qtdC / total) * 100 : 0;
    var isLider = qtdC === maior && total > 0;
    var bar = DOM.barras[cid];

    if (bar.fill) {
      bar.fill.style.width = pct + "%";
      if (pct === 0 && bar.fill.className.indexOf("vazia") === -1) {
        bar.fill.className = "barra-fill vazia";
      } else if (pct > 0 && bar.fill.className.indexOf("vazia") !== -1) {
        bar.fill.className = "barra-fill";
      }
    }
    if (bar.votos) {
      var novoTexto = qtdC + " votos (" + pct.toFixed(1) + "%)";
      if (bar.votos.textContent !== novoTexto) {
        bar.votos.textContent = novoTexto;
      }
      var novaClass = "barra-votos" + (isLider ? " lider-votos" : "");
      if (bar.votos.className !== novaClass) bar.votos.className = novaClass;
    }
    if (bar.liderTag) {
      bar.liderTag.style.display = isLider ? "inline-block" : "none";
    }
  }

  // Atualiza painel do líder
  if (DOM.liderTexto) {
    if (total === 0) {
      DOM.liderTexto.innerHTML = "Aguardando os primeiros votos...";
    } else {
      DOM.liderTexto.innerHTML =
        (encerrada ? "Vencedor: " : "Líder atual: ") +
        '<span class="lider-nome">' + CANDIDATOS[lider].nome + '</span>' +
        '<span class="lider-detalhe">' + maior + " votos de um total de " + total + "</span>";
    }
  }

  // Atualiza histórico
  atualizarHistorico();

  // Atualiza cards
  atualizarCards(encerrada);
}

function atualizarHistorico() {
  if (!DOM.historicoLista) return;
  var hist;
  try {
    var raw = localStorage.getItem(KEY_HISTORICO);
    hist = raw ? JSON.parse(raw) : [];
  } catch (e) { hist = []; }

  if (hist.length === 0) {
    DOM.historicoLista.innerHTML = '<p class="historico-vazio">Nenhum voto registrado ainda.</p>';
    return;
  }

  var html = "";
  for (var i = 0; i < hist.length; i++) {
    html += '<div class="historico-item">' +
      '<span class="historico-nome">' + hist[i].nome + '</span>' +
      '<span class="historico-hora">' + hist[i].hora + '</span></div>';
  }
  DOM.historicoLista.innerHTML = html;
}

function atualizarCards(encerrada) {
  // Botões dos candidatos
  for (var i = 0; i < CANDIDATO_IDS.length; i++) {
    var id = CANDIDATO_IDS[i];
    var c = DOM.candidatos[id];
    if (!c || !c.card || !c.btn) continue;

    c.card.className = "candidato-card" + (encerrada ? " encerrado" : "");

    if (c.badge) c.badge.style.display = "none";
    if (c.lock) c.lock.style.display = encerrada ? "flex" : "none";

    c.btn.disabled = encerrada || votando;
    c.btn.className = "card-btn-votar";

    if (encerrada) {
      c.btn.classList.add("encerrado-btn");
      if (c.btn.textContent !== "Eleição encerrada") c.btn.textContent = "Eleição encerrada";
    } else if (votando) {
      c.btn.classList.add("loading");
      if (c.btn.textContent !== "Processando...") c.btn.textContent = "Processando...";
    } else {
      if (c.btn.textContent !== "VOTAR") c.btn.textContent = "VOTAR";
    }
  }

  // Botão votar agora no hero
  if (DOM.btnVotarAgora) {
    DOM.btnVotarAgora.disabled = encerrada;
    if (encerrada) {
      DOM.btnVotarAgora.textContent = "Eleição encerrada";
      DOM.btnVotarAgora.onclick = function () {};
    } else {
      DOM.btnVotarAgora.textContent = "Votar agora";
      DOM.btnVotarAgora.onclick = function () { scrollTo("#candidatos"); };
    }
  }

  // Hero text
  if (DOM.heroTitle) {
    DOM.heroTitle.textContent = encerrada ? "Eleição Encerrada" : "Escolha seu candidato";
  }
  if (DOM.heroSubtitle) {
    DOM.heroSubtitle.textContent = encerrada
      ? "A votação foi encerrada. Confira os resultados abaixo."
      : "Sistema de votação online — transparente, seguro e em tempo real";
  }

  // Banners
  if (DOM.bannerEncerrada) DOM.bannerEncerrada.style.display = encerrada ? "inline-flex" : "none";
  if (DOM.cronGrande) DOM.cronGrande.style.display = encerrada ? "none" : "flex";
  if (DOM.bannerAlerta) DOM.bannerAlerta.style.display = encerrada ? "flex" : "none";

  // Resultado header
  if (DOM.resHeader) {
    if (encerrada) DOM.resHeader.classList.add("encerrada");
    else DOM.resHeader.classList.remove("encerrada");
  }

  // Resultado textos
  if (DOM.resTitulo) {
    DOM.resTitulo.textContent = encerrada ? "Resultado Final" : "Resultado Parcial";
  }
  if (DOM.resSubtitulo) {
    DOM.resSubtitulo.textContent = encerrada
      ? "Votação encerrada — resultado finalizado"
      : "Armazenamento local — sincronizado entre abas";
  }

  // Cronômetro resultado
  if (DOM.cronResultado) {
    DOM.cronResultado.style.display = encerrada ? "none" : "flex";
  }

  // Botão encerrar
  if (DOM.btnEncerrar) {
    DOM.btnEncerrar.style.display = encerrada ? "none" : "inline-block";
  }

  // Cronômetro header
  if (DOM.cronHeader) {
    if (encerrada) {
      DOM.cronHeader.classList.add("encerrada");
      DOM.cronHeaderIcon.textContent = "🔒";
      DOM.cronHeaderTempo.textContent = "Encerrada";
    } else {
      DOM.cronHeader.classList.remove("encerrada");
      DOM.cronHeaderIcon.textContent = "🕐";
    }
  }
}

// ===== CRONÔMETRO =====

var _lastCronMinutos = -1;

function iniciarCronometro() {
  if (eleicaoEstaEncerrada()) {
    aplicarEncerramento();
    return;
  }

  var fimRaw = localStorage.getItem(KEY_FIM);
  if (!fimRaw) {
    var fim = Date.now() + DURACAO_SEGUNDOS * 1000;
    localStorage.setItem(KEY_FIM, String(fim));
  }

  atualizarCronometro();

  timerInterval = setInterval(function () {
    var fim = parseInt(localStorage.getItem(KEY_FIM) || "0", 10);
    var restante = Math.max(0, Math.floor((fim - Date.now()) / 1000));

    if (restante <= 0) {
      localStorage.setItem(KEY_ENCERRADA, "sim");
      clearInterval(timerInterval);
      timerInterval = null;

      if (!encerramentoTocado) {
        encerramentoTocado = true;
        tocarSomEncerramento();
        mostrarToast("A eleição foi encerrada! Votação bloqueada.", "erro");
      }
      aplicarEncerramento();
    } else {
      atualizarCronometro();

      // Alerta de 1 minuto
      if (restante === 60 && !encerramentoTocado) {
        mostrarToast("Atenção: falta apenas 1 minuto para o encerramento!", "alerta");
      }
    }
  }, 1000);
}

function atualizarCronometro() {
  if (eleicaoEstaEncerrada()) return;

  var fim = parseInt(localStorage.getItem(KEY_FIM) || "0", 10);
  var restante = Math.max(0, Math.floor((fim - Date.now()) / 1000));
  var texto = formatarTempo(restante);

  // Cor baseada no tempo
  var cor = "";
  var corHex = "#00c74d";
  if (restante <= 60) { cor = "vermelho"; corHex = "#dc2626"; }
  else if (restante <= 300) { cor = "amarelo"; corHex = "#f59e0b"; }

  // Cronômetro grande
  if (DOM.cronTempo) {
    DOM.cronTempo.textContent = texto;
    var novaClass = "cronometro-numero" + (cor ? " " + cor : "");
    if (DOM.cronTempo.className !== novaClass) DOM.cronTempo.className = novaClass;
  }
  if (DOM.cronGrande) {
    var novaGrande = "cronometro-grande" + (cor ? " " + cor : "");
    if (DOM.cronGrande.className !== novaGrande) DOM.cronGrande.className = novaGrande;
  }

  // Cronômetro header
  if (DOM.cronHeaderTempo) {
    DOM.cronHeaderTempo.textContent = texto;
    DOM.cronHeaderTempo.style.color = corHex;
  }

  // Cronômetro resultado
  if (DOM.cronResultadoTempo) {
    DOM.cronResultadoTempo.textContent = texto;
    DOM.cronResultadoTempo.style.color = corHex;
  }
}

function aplicarEncerramento() {
  _lastVotosStr = null; // Força re-render
  atualizarResultados();
}

// ===== FUNÇÃO DE VOTAR (múltiplos votos ilimitados) =====

function votar(idCandidato) {
  if (eleicaoEstaEncerrada()) {
    mostrarToast("A eleição já foi encerrada. Votação bloqueada.", "erro");
    return;
  }
  if (votando) return;

  var candidato = CANDIDATOS[idCandidato];
  if (!candidato) return;

  if (!confirm("Confirmar voto em " + candidato.nome + "?")) return;

  votando = true;
  atualizarCards(true); // Encerrada=false, votando=true → mostra "Processando..."

  // Som da urna
  tocarSomUrna();

  // Registra o voto após animação visual
  setTimeout(function () {
    try {
      var votos = getVotos();
      votos[idCandidato] = (votos[idCandidato] || 0) + 1;
      saveVotos(votos);

      // Histórico
      var agora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      var hist;
      try {
        hist = JSON.parse(localStorage.getItem(KEY_HISTORICO) || "[]");
      } catch (e) { hist = []; }
      hist.unshift({ candidato: idCandidato, nome: candidato.nome, hora: agora });
      if (hist.length > 5) hist.length = 5;
      localStorage.setItem(KEY_HISTORICO, JSON.stringify(hist));

      var totalNovo = votos[idCandidato];
      mostrarToast("Voto #" + totalNovo + " em " + candidato.nome + " registrado!", "sucesso");

      _lastVotosStr = null;
      atualizarResultados();
    } catch (erro) {
      console.error("Erro ao registrar voto:", erro);
      mostrarToast("Erro ao registrar voto. Tente novamente.", "erro");
    } finally {
      votando = false;
      atualizarCards(false);
    }
  }, 800); // Reduzido de 1200ms para 800ms (mais responsivo)
}

// ===== FUNÇÕES DE CONTROLE =====

function forcarEncerramento() {
  localStorage.setItem(KEY_ENCERRADA, "sim");
  localStorage.setItem(KEY_FIM, String(Date.now()));
  encerramentoTocado = true;

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  tocarSomEncerramento();
  mostrarToast("Eleição encerrada manualmente.", "erro");
  aplicarEncerramento();
}

function resetarEleicao() {
  var votos = {};
  for (var i = 0; i < CANDIDATO_IDS.length; i++) {
    votos[CANDIDATO_IDS[i]] = 0;
  }
  saveVotos(votos);
  localStorage.removeItem(KEY_FIM);
  localStorage.removeItem(KEY_ENCERRADA);
  localStorage.removeItem(KEY_HISTORICO);
  encerramentoTocado = false;
  votando = false;
  _lastVotosStr = null;

  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  mostrarToast("Eleição reiniciada. Cronômetro reiniciado.", "info");
  iniciarCronometro();
  atualizarResultados();
}

// ===== SCROLL HELPER =====

function scrollTo(seletor) {
  var el = document.querySelector(seletor);
  if (el) el.scrollIntoView({ behavior: "smooth" });
}

// ===== INICIALIZAÇÃO =====

function init() {
  // Cache de elementos DOM
  cacheDom();

  // Pré-carrega áudio
  initAudioUrna();

  // Inicializa votos
  initializeVotos();

  // Primeira renderização
  atualizarResultados();

  // Inicia cronômetro
  iniciarCronometro();

  // Escuta mudanças em outras abas
  window.addEventListener("storage", function (e) {
    if (e.key === KEY_VOTOS) {
      invalidateCache();
      _lastVotosStr = null;
      atualizarResultados();
    }
    if (e.key === KEY_HISTORICO) {
      atualizarHistorico();
    }
    if (e.key === KEY_ENCERRADA && e.newValue === "sim") {
      if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
      aplicarEncerramento();
    }
  });

  // Expõe funções globais
  window.votar = votar;
  window.forcarEncerramento = forcarEncerramento;
  window.resetarEleicao = resetarEleicao;
  window.scrollTo = scrollTo;
  window.compartilharLink = compartilharLink;
}

// Inicia quando o DOM estiver pronto
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
